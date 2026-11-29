import { Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets/interfaces';
import { Chess, Move } from 'chess.js';
import { Model } from 'mongoose';
import { Server, Socket } from 'socket.io';
import { Game, GameDocument } from '../schemas/game.schema';

export const START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export enum ServerEvents {
  GAME_EVENT = 'gameEvent',
  PLAYER_ASSIGNED = 'playerAssigned',
  INVALID_MOVE = 'invalidMove',
}

export enum ClientEvents {
  JOIN_GAME = 'joinGame',
  LEAVE_GAME = 'leaveGame',
  MAKE_MOVE = 'makeMove',
}

type Color = 'w' | 'b';

interface JoinGameBody {
  gameId: string;
  playerName: string;
  preferredColor?: 'white' | 'black';
}

interface MakeMoveBody {
  gameId: string;
  move: { from: string; to: string; promotion?: string } | string;
}

/** The seat a connected socket occupies. `color: null` means spectator. */
interface SeatAssignment {
  gameId: string;
  color: Color | null;
}

export interface GameStatePayload {
  gameId: string;
  fen: string;
  history: Move[];
  whitePlayer?: string;
  blackPlayer?: string;
}

const seatField = (color: Color) =>
  color === 'w' ? 'whitePlayer' : 'blackPlayer';

const toPayload = (game: Game): GameStatePayload => ({
  gameId: game.gameId,
  fen: game.fen,
  history: game.history,
  whitePlayer: game.whitePlayer,
  blackPlayer: game.blackPlayer,
});

@WebSocketGateway({ cors: true })
export class Gateway
  implements OnModuleInit, OnGatewayConnection, OnGatewayDisconnect
{
  constructor(@InjectModel(Game.name) private gameModel: Model<GameDocument>) {}

  @WebSocketServer()
  server: Server;
  logger: Logger = new Logger('wsGateway');

  /**
   * Which seat each connected socket holds. In memory only: seats are
   * re-established on reconnect by matching the player name stored on the game.
   */
  private seats = new Map<string, SeatAssignment>();

  onModuleInit() {
    this.logger.log('Gateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(`connected ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`disconnected ${client.id}`);
    this.seats.delete(client.id);
  }

  @SubscribeMessage(ClientEvents.JOIN_GAME)
  async onJoinGame(
    @MessageBody() body: JoinGameBody,
    @ConnectedSocket() client: Socket,
  ) {
    const { gameId, playerName, preferredColor } = body;
    if (!gameId) return;

    let game = await this.gameModel.findOne({ gameId });
    if (!game) {
      game = new this.gameModel({ gameId, fen: START_FEN, history: [] });
    }

    const color = this.assignSeat(game, playerName, preferredColor, client.id);
    this.seats.set(client.id, { gameId, color });

    client.join(gameId);
    await game.save();

    client.emit(ServerEvents.PLAYER_ASSIGNED, { gameId, color });
    this.server.in(gameId).emit(ServerEvents.GAME_EVENT, toPayload(game));
  }

  @SubscribeMessage(ClientEvents.LEAVE_GAME)
  onLeaveGame(
    @MessageBody() body: { gameId: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.leave(body.gameId);
    this.seats.delete(client.id);
  }

  @SubscribeMessage(ClientEvents.MAKE_MOVE)
  async onMakeMove(
    @MessageBody() body: MakeMoveBody,
    @ConnectedSocket() client: Socket,
  ) {
    const { gameId, move } = body;
    const seat = this.seats.get(client.id);

    if (!seat || seat.gameId !== gameId || !seat.color) {
      return this.rejectMove(client, body, 'not a player in this game');
    }

    const game = await this.gameModel.findOne({ gameId });
    if (!game) {
      return this.rejectMove(client, body, 'game not found');
    }

    const chess = new Chess(game.fen);
    if (chess.turn() !== seat.color) {
      return this.rejectMove(client, body, 'not your turn', game);
    }

    let result: Move | null = null;
    try {
      result = chess.move(move);
    } catch {
      // chess.js throws on illegal moves
    }
    if (!result) {
      return this.rejectMove(client, body, 'illegal move', game);
    }

    game.fen = chess.fen();
    game.history = [...game.history, result];
    await game.save();

    this.server.in(gameId).emit(ServerEvents.GAME_EVENT, toPayload(game));
  }

  /**
   * Picks a seat for a joining player. A player whose name already holds a
   * seat gets it back, unless another connected socket is sitting in it.
   * Otherwise the preferred color is tried first. Returns null for spectators.
   */
  private assignSeat(
    game: Game,
    playerName: string,
    preferredColor: JoinGameBody['preferredColor'],
    socketId: string,
  ): Color | null {
    const colors: Color[] = ['w', 'b'];

    const reclaimable = colors.find(
      (color) =>
        game[seatField(color)] === playerName &&
        !this.isSeatOccupied(game.gameId, color, socketId),
    );
    if (reclaimable) return reclaimable;

    const order: Color[] = preferredColor === 'black' ? ['b', 'w'] : ['w', 'b'];
    const open = order.find((color) => !game[seatField(color)]);
    if (!open) return null;

    game[seatField(open)] = playerName;
    return open;
  }

  private isSeatOccupied(gameId: string, color: Color, exceptSocketId: string) {
    for (const [socketId, seat] of this.seats) {
      if (
        socketId !== exceptSocketId &&
        seat.gameId === gameId &&
        seat.color === color
      ) {
        return true;
      }
    }
    return false;
  }

  private rejectMove(
    client: Socket,
    body: MakeMoveBody,
    reason: string,
    game?: Game,
  ) {
    client.emit(ServerEvents.INVALID_MOVE, {
      gameId: body.gameId,
      move: body.move,
      reason,
    });
    // Resynchronise the client, which applied the move optimistically.
    if (game) client.emit(ServerEvents.GAME_EVENT, toPayload(game));
  }
}
