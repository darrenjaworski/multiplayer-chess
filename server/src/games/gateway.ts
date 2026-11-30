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
import {
  CLIENT_EVENTS,
  ClientEvent,
  ClientToServerEvents,
  MakeMovePayload,
  SERVER_EVENTS,
  ServerToClientEvents,
} from '../../../contract/contract';
import { Game, GameDocument } from '../schemas/game.schema';
import { activeGameExpiry } from './game-lifetime';
import { GameResult, toState } from './game-state';
import { SeatsService } from './seats.service';
import { parseGameRef, parseJoinGame, parseMakeMove } from './validation';

/**
 * Real-time half of the games API. Reads and creation live in
 * GamesController (REST); joining a seat and moving happen here because seat
 * ownership is tied to the socket connection. Event names and payloads come
 * from contract/contract.ts, and the typed sockets check every emit.
 */
export type GameSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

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
  server: Server<ClientToServerEvents, ServerToClientEvents>;
  logger: Logger = new Logger('wsGateway');

  onModuleInit() {
    this.logger.log('Gateway initialized');
  }

  handleConnection(client: GameSocket) {
    this.logger.log(`connected ${client.id}`);
  }

  handleDisconnect(client: GameSocket) {
    this.logger.log(`disconnected ${client.id}`);
    this.releaseSeat(client.id);
  }

  @SubscribeMessage(CLIENT_EVENTS.joinGame)
  async onJoinGame(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: GameSocket,
  ) {
    const request = parseJoinGame(body);
    if (!request) return this.rejectRequest(client, CLIENT_EVENTS.joinGame);
    const { gameId, playerName, preferredColor, seatToken } = request;

    const game = await this.gameModel.findOne({ gameId });
    if (!game) {
      client.emit(SERVER_EVENTS.gameNotFound, { gameId });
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
    client.emit(SERVER_EVENTS.playerAssigned, { gameId, ...seat });
    this.server.in(gameId).emit(SERVER_EVENTS.gameEvent, toState(game));
    if (color) this.server.emit(SERVER_EVENTS.openGamesChanged);
  }

  @SubscribeMessage(CLIENT_EVENTS.leaveGame)
  onLeaveGame(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: GameSocket,
  ) {
    const request = parseGameRef(body);
    if (!request) return this.rejectRequest(client, CLIENT_EVENTS.leaveGame);
    client.leave(request.gameId);
    this.releaseSeat(client.id);
  }

  @SubscribeMessage(CLIENT_EVENTS.makeMove)
  async onMakeMove(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: GameSocket,
  ) {
    const request = parseMakeMove(body);
    if (!request) return this.rejectRequest(client, CLIENT_EVENTS.makeMove);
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

    this.server.in(gameId).emit(SERVER_EVENTS.gameEvent, toState(game));
  }

  /** A seated player concedes; the opponent wins. */
  @SubscribeMessage(CLIENT_EVENTS.resign)
  async onResign(
    @MessageBody() body: unknown,
    @ConnectedSocket() client: GameSocket,
  ) {
    const request = parseGameRef(body);
    if (!request) return this.rejectRequest(client, CLIENT_EVENTS.resign);
    const { gameId } = request;

    const seat = this.seats.seatOf(client.id);
    if (!seat || seat.gameId !== gameId || !seat.color) {
      return this.rejectRequest(
        client,
        CLIENT_EVENTS.resign,
        'not a player in this game',
      );
    }

    const game = await this.gameModel.findOne({ gameId });
    if (!game) {
      return this.rejectRequest(client, CLIENT_EVENTS.resign, 'game not found');
    }
    if (game.result) {
      return this.rejectRequest(client, CLIENT_EVENTS.resign, 'game is over');
    }
    if (!game.whitePlayer || !game.blackPlayer) {
      return this.rejectRequest(
        client,
        CLIENT_EVENTS.resign,
        'no opponent yet',
      );
    }

    game.result = {
      winner: seat.color === 'w' ? 'b' : 'w',
      reason: 'resignation',
    };
    await game.save();
    this.server.in(gameId).emit(SERVER_EVENTS.gameEvent, toState(game));
  }

  private releaseSeat(socketId: string) {
    const seat = this.seats.release(socketId);
    if (seat?.color) this.server.emit(SERVER_EVENTS.openGamesChanged);
  }

  private rejectRequest(
    client: GameSocket,
    event: ClientEvent,
    reason?: string,
  ) {
    client.emit(SERVER_EVENTS.invalidRequest, {
      event,
      ...(reason ? { reason } : {}),
    });
  }

  private rejectMove(
    client: GameSocket,
    body: MakeMovePayload,
    reason: string,
    game?: Game,
  ) {
    client.emit(SERVER_EVENTS.invalidMove, {
      gameId: body.gameId,
      move: body.move,
      reason,
    });
    // Resynchronise the client, which applied the move optimistically.
    if (game) client.emit(SERVER_EVENTS.gameEvent, toState(game));
  }
}
