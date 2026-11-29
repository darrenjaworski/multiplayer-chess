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
import { toState } from './game-state';
import { PreferredColor, SeatsService } from './seats.service';

/**
 * Real-time half of the games API. Reads and creation live in
 * GamesController (REST); joining a seat and moving happen here because seat
 * ownership is tied to the socket connection.
 */
export enum ServerEvents {
  GAME_EVENT = 'gameEvent',
  PLAYER_ASSIGNED = 'playerAssigned',
  INVALID_MOVE = 'invalidMove',
  GAME_NOT_FOUND = 'gameNotFound',
  /** Payload-free hint for clients to refetch GET /games?status=open. */
  OPEN_GAMES_CHANGED = 'openGamesChanged',
}

export enum ClientEvents {
  JOIN_GAME = 'joinGame',
  LEAVE_GAME = 'leaveGame',
  MAKE_MOVE = 'makeMove',
}

interface JoinGameBody {
  gameId: string;
  playerName: string;
  preferredColor?: PreferredColor;
}

interface MakeMoveBody {
  gameId: string;
  move: { from: string; to: string; promotion?: string } | string;
}

@WebSocketGateway({ cors: true })
export class Gateway
  implements OnModuleInit, OnGatewayConnection, OnGatewayDisconnect
{
  constructor(
    @InjectModel(Game.name) private gameModel: Model<GameDocument>,
    private seats: SeatsService,
  ) {}

  @WebSocketServer()
  server: Server;
  logger: Logger = new Logger('wsGateway');

  onModuleInit() {
    this.logger.log('Gateway initialized');
  }

  handleConnection(client: Socket) {
    this.logger.log(`connected ${client.id}`);
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`disconnected ${client.id}`);
    this.releaseSeat(client.id);
  }

  @SubscribeMessage(ClientEvents.JOIN_GAME)
  async onJoinGame(
    @MessageBody() body: JoinGameBody,
    @ConnectedSocket() client: Socket,
  ) {
    const { gameId, playerName, preferredColor } = body;

    const game = await this.gameModel.findOne({ gameId });
    if (!game) {
      client.emit(ServerEvents.GAME_NOT_FOUND, { gameId });
      return;
    }

    const color = this.seats.take(client.id, game, playerName, preferredColor);
    client.join(gameId);
    await game.save();

    client.emit(ServerEvents.PLAYER_ASSIGNED, { gameId, color });
    this.server.in(gameId).emit(ServerEvents.GAME_EVENT, toState(game));
    if (color) this.server.emit(ServerEvents.OPEN_GAMES_CHANGED);
  }

  @SubscribeMessage(ClientEvents.LEAVE_GAME)
  onLeaveGame(
    @MessageBody() body: { gameId: string },
    @ConnectedSocket() client: Socket,
  ) {
    client.leave(body.gameId);
    this.releaseSeat(client.id);
  }

  @SubscribeMessage(ClientEvents.MAKE_MOVE)
  async onMakeMove(
    @MessageBody() body: MakeMoveBody,
    @ConnectedSocket() client: Socket,
  ) {
    const { gameId, move } = body;
    const seat = this.seats.seatOf(client.id);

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

    this.server.in(gameId).emit(ServerEvents.GAME_EVENT, toState(game));
  }

  private releaseSeat(socketId: string) {
    const seat = this.seats.release(socketId);
    if (seat?.color) this.server.emit(ServerEvents.OPEN_GAMES_CHANGED);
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
    if (game) client.emit(ServerEvents.GAME_EVENT, toState(game));
  }
}
