import { Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Chess, Move } from 'chess.js';
import { Model } from 'mongoose';
import { Server, Socket } from 'socket.io';
import { Game, GameDocument } from '../schemas/game.schema';
import { activeGameExpiry } from './game-lifetime';
import { GameResult, toState } from './game-state';
import { SeatsService } from './seats.service';
import {
  MakeMoveRequest,
  parseGameRef,
  parseJoinGame,
  parseMakeMove,
} from './validation';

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
  /** A payload failed validation; carries only the event name. */
  INVALID_REQUEST = 'invalidRequest',
  /** Payload-free hint for clients to refetch GET /games?status=open. */
  OPEN_GAMES_CHANGED = 'openGamesChanged',
}

export enum ClientEvents {
  JOIN_GAME = 'joinGame',
  LEAVE_GAME = 'leaveGame',
  MAKE_MOVE = 'makeMove',
  RESIGN = 'resign',
}

/** The game's result after a move, or null if play continues. */
function resultOf(chess: Chess): GameResult | null {
  if (chess.isCheckmate()) {
    // The side to move has been mated, so the other side won.
    return { winner: chess.turn() === 'w' ? 'b' : 'w', reason: 'checkmate' };
  }
  if (chess.isStalemate()) return { winner: null, reason: 'stalemate' };
  if (chess.isDraw()) return { winner: null, reason: 'draw' };
  return null;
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
    @MessageBody() body: unknown,
    @ConnectedSocket() client: Socket,
  ) {
    const request = parseJoinGame(body);
    if (!request) return this.rejectRequest(client, ClientEvents.JOIN_GAME);
    const { gameId, playerName, preferredColor, seatToken } = request;

    const game = await this.gameModel.findOne({ gameId });
    if (!game) {
      client.emit(ServerEvents.GAME_NOT_FOUND, { gameId });
      return;
    }

    const seat = this.seats.take(
      client.id,
      game,
      playerName,
      preferredColor,
      seatToken,
    );
    const { color } = seat;
    // Players keep a game alive; spectators don't.
    if (color) game.expiresAt = activeGameExpiry();
    client.join(gameId);
    await game.save();

    // The token is only sent once, to the player who took the seat.
    client.emit(ServerEvents.PLAYER_ASSIGNED, { gameId, ...seat });
    this.server.in(gameId).emit(ServerEvents.GAME_EVENT, toState(game));
    if (color) this.server.emit(ServerEvents.OPEN_GAMES_CHANGED);
  }

  @SubscribeMessage(ClientEvents.LEAVE_GAME)
  onLeaveGame(@MessageBody() body: unknown, @ConnectedSocket() client: Socket) {
    const request = parseGameRef(body);
    if (!request) return this.rejectRequest(client, ClientEvents.LEAVE_GAME);
    client.leave(request.gameId);
    this.releaseSeat(client.id);
  }

  @SubscribeMessage(ClientEvents.MAKE_MOVE)
  async onMakeMove(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: Socket,
  ) {
    const request = parseMakeMove(body);
    if (!request) return this.rejectRequest(client, ClientEvents.MAKE_MOVE);
    const { gameId, move } = request;
    const seat = this.seats.seatOf(client.id);

    if (!seat || seat.gameId !== gameId || !seat.color) {
      return this.rejectMove(client, request, 'not a player in this game');
    }

    const game = await this.gameModel.findOne({ gameId });
    if (!game) {
      return this.rejectMove(client, request, 'game not found');
    }

    if (game.result) {
      return this.rejectMove(client, request, 'game is over', game);
    }

    const chess = new Chess(game.fen);
    if (chess.turn() !== seat.color) {
      return this.rejectMove(client, request, 'not your turn', game);
    }

    let result: Move | null = null;
    try {
      result = chess.move(move);
    } catch {
      // chess.js throws on illegal moves
    }
    if (!result) {
      return this.rejectMove(client, request, 'illegal move', game);
    }

    game.fen = chess.fen();
    game.history = [...game.history, result];
    game.expiresAt = activeGameExpiry();
    const outcome = resultOf(chess);
    if (outcome) game.result = outcome;
    await game.save();

    this.server.in(gameId).emit(ServerEvents.GAME_EVENT, toState(game));
  }

  /** A seated player concedes; the opponent wins. */
  @SubscribeMessage(ClientEvents.RESIGN)
  async onResign(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: Socket,
  ) {
    const request = parseGameRef(body);
    if (!request) return this.rejectRequest(client, ClientEvents.RESIGN);
    const { gameId } = request;

    const seat = this.seats.seatOf(client.id);
    if (!seat || seat.gameId !== gameId || !seat.color) {
      return this.rejectRequest(
        client,
        ClientEvents.RESIGN,
        'not a player in this game',
      );
    }

    const game = await this.gameModel.findOne({ gameId });
    if (!game) {
      return this.rejectRequest(client, ClientEvents.RESIGN, 'game not found');
    }
    if (game.result) {
      return this.rejectRequest(client, ClientEvents.RESIGN, 'game is over');
    }
    if (!game.whitePlayer || !game.blackPlayer) {
      return this.rejectRequest(client, ClientEvents.RESIGN, 'no opponent yet');
    }

    game.result = {
      winner: seat.color === 'w' ? 'b' : 'w',
      reason: 'resignation',
    };
    await game.save();
    this.server.in(gameId).emit(ServerEvents.GAME_EVENT, toState(game));
  }

  private releaseSeat(socketId: string) {
    const seat = this.seats.release(socketId);
    if (seat?.color) this.server.emit(ServerEvents.OPEN_GAMES_CHANGED);
  }

  private rejectRequest(client: Socket, event: ClientEvents, reason?: string) {
    client.emit(ServerEvents.INVALID_REQUEST, {
      event,
      ...(reason ? { reason } : {}),
    });
  }

  private rejectMove(
    client: Socket,
    body: MakeMoveRequest,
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
