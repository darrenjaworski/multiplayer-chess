import { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import request from 'supertest';
import { GamesController } from '../src/games/games.controller';
import { Gateway } from '../src/games/gateway';
import { SeatsService } from '../src/games/seats.service';
import { Game } from '../src/schemas/game.schema';

/**
 * Drives the real controller, gateway and seat tracking through Nest's HTTP
 * and Socket.IO layers, so routing, event names, status codes and CORS are
 * exercised the way the client uses them. Only MongoDB is replaced, by an
 * in-memory stand-in for the Mongoose model.
 */
function inMemoryGameModel() {
  const docs = new Map<string, any>();
  function GameModel(this: any, data: Record<string, unknown>) {
    Object.assign(this, data);
    this.save = async () => {
      docs.set(this.gameId, this);
      return this;
    };
  }
  GameModel.find = async () => [...docs.values()];
  GameModel.findOne = async ({ gameId }: { gameId: string }) =>
    docs.get(gameId) ?? null;
  return GameModel;
}

/** Resolves with the next payload of `event` on `socket`. */
const next = <T = any>(socket: Socket, event: string) =>
  new Promise<T>((resolve) => socket.once(event, resolve));

/**
 * Resolves with the first payload of `event` that satisfies `matches`.
 * Joining also broadcasts gameEvent to the room, so tests wait for the
 * state they expect rather than for whichever event arrives next.
 */
const nextMatching = <T = any>(
  socket: Socket,
  event: string,
  matches: (payload: T) => boolean,
) =>
  new Promise<T>((resolve) => {
    const listener = (payload: T) => {
      if (!matches(payload)) return;
      socket.off(event, listener);
      resolve(payload);
    };
    socket.on(event, listener);
  });

describe('Games API (e2e)', () => {
  let app: INestApplication;
  let url: string;
  const sockets: Socket[] = [];

  const connect = async () => {
    const socket = io(url, { transports: ['websocket'], forceNew: true });
    sockets.push(socket);
    await next(socket, 'connect');
    return socket;
  };

  const createGame = async () =>
    (await request(app.getHttpServer()).post('/games').expect(201)).body
      .gameId as string;

  /** Joins and resolves with this socket's seat assignment. */
  const join = async (
    socket: Socket,
    gameId: string,
    playerName: string,
    extra: Record<string, unknown> = {},
  ) => {
    const assigned = next(socket, 'playerAssigned');
    socket.emit('joinGame', { gameId, playerName, ...extra });
    return assigned;
  };

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [GamesController],
      providers: [
        Gateway,
        SeatsService,
        { provide: getModelToken(Game.name), useValue: inMemoryGameModel() },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.enableCors();
    await app.listen(0);
    const { port } = app.getHttpServer().address() as AddressInfo;
    url = `http://localhost:${port}`;
  });

  afterEach(async () => {
    sockets.splice(0).forEach((socket) => socket.close());
    await app.close();
  });

  describe('REST', () => {
    it('creates a game and returns it by id', async () => {
      const gameId = await createGame();

      const { body } = await request(app.getHttpServer())
        .get(`/games/${gameId}`)
        .expect(200);
      expect(body).toMatchObject({ gameId, history: [] });
      expect(body).not.toHaveProperty('expiresAt');
    });

    it('answers 404 for an unknown game and 400 for a malformed id', async () => {
      await request(app.getHttpServer())
        .get('/games/11111111-1111-4111-8111-111111111111')
        .expect(404);
      await request(app.getHttpServer()).get('/games/nope').expect(400);
    });

    it('answers 400 for an unknown status filter', async () => {
      await request(app.getHttpServer())
        .get('/games?status=finished')
        .expect(400);
    });

    it('allows cross-origin requests from the client', async () => {
      await request(app.getHttpServer())
        .get('/games?status=open')
        .set('Origin', 'http://localhost:5173')
        .expect('Access-Control-Allow-Origin', '*')
        .expect(200, []);
    });
  });

  describe('a game over Socket.IO', () => {
    it('seats two players, lists the game while it is open, and relays moves', async () => {
      const gameId = await createGame();
      const alice = await connect();
      const bob = await connect();

      const aliceSeat = await join(alice, gameId, 'Alice', {
        preferredColor: 'white',
      });
      expect(aliceSeat).toMatchObject({ gameId, color: 'w' });
      expect(aliceSeat.seatToken).toEqual(expect.any(String));

      const open = await request(app.getHttpServer()).get('/games?status=open');
      expect(open.body).toEqual([{ gameId, whitePlayer: 'Alice' }]);

      expect(await join(bob, gameId, 'Bob')).toMatchObject({ color: 'b' });
      const stillOpen = await request(app.getHttpServer()).get(
        '/games?status=open',
      );
      expect(stillOpen.body).toEqual([]);

      const bobSees = nextMatching(
        bob,
        'gameEvent',
        (s) => s.history.length > 0,
      );
      alice.emit('makeMove', { gameId, move: { from: 'e2', to: 'e4' } });
      expect((await bobSees).history.map((m: any) => m.san)).toEqual(['e4']);
    });

    it('rejects a move out of turn with a reason', async () => {
      const gameId = await createGame();
      const alice = await connect();
      const bob = await connect();
      await join(alice, gameId, 'Alice', { preferredColor: 'white' });
      await join(bob, gameId, 'Bob');

      const rejected = next(bob, 'invalidMove');
      bob.emit('makeMove', { gameId, move: { from: 'e7', to: 'e5' } });
      expect(await rejected).toMatchObject({ reason: 'not your turn' });
    });

    it('records a resignation for both players and over REST', async () => {
      const gameId = await createGame();
      const alice = await connect();
      const bob = await connect();
      await join(alice, gameId, 'Alice', { preferredColor: 'white' });
      await join(bob, gameId, 'Bob');

      const aliceSees = nextMatching(alice, 'gameEvent', (s) => !!s.result);
      bob.emit('resign', { gameId });
      expect((await aliceSees).result).toEqual({
        winner: 'w',
        reason: 'resignation',
      });

      const { body } = await request(app.getHttpServer()).get(
        `/games/${gameId}`,
      );
      expect(body.result).toEqual({ winner: 'w', reason: 'resignation' });
    });

    it('gives a seat back to a reconnecting player with its token', async () => {
      const gameId = await createGame();
      const alice = await connect();
      const { seatToken } = await join(alice, gameId, 'Alice');
      await join(await connect(), gameId, 'Bob');
      alice.close();

      const aliceAgain = await connect();
      expect(await join(aliceAgain, gameId, 'Alice', { seatToken })).toEqual({
        gameId,
        color: 'w',
      });
    });

    it('rejects malformed payloads with invalidRequest', async () => {
      const socket = await connect();
      const rejected = next(socket, 'invalidRequest');
      socket.emit('joinGame', { gameId: { $ne: '' }, playerName: 'x' });
      expect(await rejected).toEqual({ event: 'joinGame' });
    });

    it('tells a client when a game does not exist', async () => {
      const socket = await connect();
      const missing = next(socket, 'gameNotFound');
      socket.emit('joinGame', {
        gameId: '11111111-1111-4111-8111-111111111111',
        playerName: 'x',
      });
      expect(await missing).toEqual({
        gameId: '11111111-1111-4111-8111-111111111111',
      });
    });
  });
});
