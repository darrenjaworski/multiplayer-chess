import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Server, Socket } from 'socket.io';
import { Game } from '../schemas/game.schema';
import { START_FEN } from './game-state';
import { Gateway } from './gateway';
import { SeatsService } from './seats.service';

const GAME = '11111111-1111-4111-8111-111111111111';
const MISSING = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';

const AFTER_E4_FEN =
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

type MockSocket = Partial<Socket> & {
  id: string;
  emit: jest.Mock;
  join: jest.Mock;
  leave: jest.Mock;
};

const createClient = (id: string): MockSocket => ({
  id,
  emit: jest.fn(),
  join: jest.fn(),
  leave: jest.fn(),
});

/** The payload a client received for `event`, from its most recent emit. */
const lastEmit = (client: MockSocket, event: string) =>
  [...client.emit.mock.calls].reverse().find(([e]) => e === event)?.[1];

describe('Gateway', () => {
  let gateway: Gateway;
  let server: { in: jest.Mock; emit: jest.Mock };
  let games: Record<string, any>;
  let gameModel: { findOne: jest.Mock };

  /** Stores a game the way POST /games would. */
  const seed = (gameId = GAME) => {
    const doc: any = { gameId, fen: START_FEN, history: [] };
    doc.save = jest.fn().mockResolvedValue(doc);
    games[gameId] = doc;
    return doc;
  };

  beforeEach(async () => {
    games = {};
    gameModel = {
      findOne: jest
        .fn()
        .mockImplementation(async ({ gameId }) => games[gameId] ?? null),
    };

    server = {
      in: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        Gateway,
        SeatsService,
        { provide: getModelToken(Game.name), useValue: gameModel },
      ],
    }).compile();

    gateway = module.get<Gateway>(Gateway);
    gateway.server = server as unknown as Server;
    seed();
  });

  const join = (
    client: MockSocket,
    playerName: string,
    extra: {
      preferredColor?: string;
      seatToken?: string;
      gameId?: string;
    } = {},
  ) =>
    gateway.onJoinGame(
      { gameId: GAME, playerName, ...extra },
      client as unknown as Socket,
    );

  const move = (client: MockSocket, m: any, gameId = GAME) =>
    gateway.onMakeMove({ gameId, move: m }, client as unknown as Socket);

  describe('onJoinGame', () => {
    it('seats the player, persists the name and sends their color and token', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice', { preferredColor: 'black' });

      expect(games[GAME].blackPlayer).toBe('Alice');
      expect(games[GAME].save).toHaveBeenCalled();
      expect(alice.join).toHaveBeenCalledWith(GAME);
      expect(lastEmit(alice, 'playerAssigned')).toEqual({
        gameId: GAME,
        color: 'b',
        seatToken: expect.any(String),
      });
    });

    it('gives a seat back to a reconnecting player who presents its token', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      const { seatToken } = lastEmit(alice, 'playerAssigned');
      await join(createClient('b'), 'Bob');
      gateway.handleDisconnect(alice as unknown as Socket);

      const aliceAgain = createClient('a2');
      await join(aliceAgain, 'Alice', { seatToken });

      expect(lastEmit(aliceAgain, 'playerAssigned')).toEqual({
        gameId: GAME,
        color: 'w',
      });
    });

    it('does not let someone take a seat by reusing the player name', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      await join(createClient('b'), 'Bob');
      gateway.handleDisconnect(alice as unknown as Socket);

      const impostor = createClient('x');
      await join(impostor, 'Alice');

      expect(lastEmit(impostor, 'playerAssigned')).toEqual({
        gameId: GAME,
        color: null,
      });
    });

    it('broadcasts the game state to the room without seat tokens', async () => {
      await join(createClient('a'), 'Alice');

      expect(server.in).toHaveBeenCalledWith(GAME);
      expect(server.emit).toHaveBeenCalledWith('gameEvent', {
        gameId: GAME,
        fen: START_FEN,
        history: [],
        whitePlayer: 'Alice',
        blackPlayer: undefined,
      });
    });

    it('tells the client when the game does not exist', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice', { gameId: MISSING });

      expect(lastEmit(alice, 'gameNotFound')).toEqual({ gameId: MISSING });
      expect(alice.join).not.toHaveBeenCalled();
    });

    it.each([
      ['a query-operator game id', { gameId: { $ne: '' }, playerName: 'A' }],
      ['a malformed game id', { gameId: 'g1', playerName: 'A' }],
      ['a blank name', { gameId: GAME, playerName: '  ' }],
      ['a non-object body', 'nonsense'],
    ])('rejects %s before touching the database', async (_label, body: any) => {
      const client = createClient('a');
      await gateway.onJoinGame(body, client as unknown as Socket);

      expect(gameModel.findOne).not.toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
      expect(lastEmit(client, 'invalidRequest')).toEqual({
        event: 'joinGame',
      });
    });

    it('lets open-game lists know when a player takes a seat', async () => {
      await join(createClient('a'), 'Alice');
      expect(server.emit).toHaveBeenCalledWith('openGamesChanged');
    });

    it('does not notify open-game lists when a spectator joins', async () => {
      await join(createClient('a'), 'Alice');
      await join(createClient('b'), 'Bob');
      server.emit.mockClear();

      await join(createClient('c'), 'Carol');

      expect(server.emit).not.toHaveBeenCalledWith('openGamesChanged');
    });
  });

  describe('game lifetime', () => {
    const NOW = Date.parse('2026-11-29T12:00:00Z');
    const WEEK = 7 * 24 * 60 * 60 * 1000;

    beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
    afterEach(() => jest.restoreAllMocks());

    it('keeps a game alive for a week after a player takes a seat', async () => {
      await join(createClient('a'), 'Alice');
      expect(games[GAME].expiresAt).toEqual(new Date(NOW + WEEK));
    });

    it('keeps a game alive for a week after a move', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      await join(createClient('b'), 'Bob');

      (Date.now as jest.Mock).mockReturnValue(NOW + 1000);
      await move(alice, { from: 'e2', to: 'e4' });

      expect(games[GAME].expiresAt).toEqual(new Date(NOW + 1000 + WEEK));
    });

    it('does not let spectators keep a game alive', async () => {
      await join(createClient('a'), 'Alice');
      await join(createClient('b'), 'Bob');
      const expiry = games[GAME].expiresAt;

      (Date.now as jest.Mock).mockReturnValue(NOW + 5000);
      await join(createClient('c'), 'Carol');

      expect(games[GAME].expiresAt).toEqual(expiry);
    });

    it('never sends the expiry to clients', async () => {
      await join(createClient('a'), 'Alice');
      const [, state] = server.emit.mock.calls.find(
        ([event]) => event === 'gameEvent',
      );
      expect(state).not.toHaveProperty('expiresAt');
    });
  });

  describe('game results', () => {
    let alice: MockSocket;
    let bob: MockSocket;

    beforeEach(async () => {
      alice = createClient('a');
      bob = createClient('b');
      await join(alice, 'Alice', { preferredColor: 'white' });
      await join(bob, 'Bob');
    });

    const foolsMate = async () => {
      await move(alice, { from: 'f2', to: 'f3' });
      await move(bob, { from: 'e7', to: 'e5' });
      await move(alice, { from: 'g2', to: 'g4' });
      await move(bob, { from: 'd8', to: 'h4' });
    };

    it('records checkmate as a win for the mating side', async () => {
      await foolsMate();

      expect(games[GAME].result).toEqual({ winner: 'b', reason: 'checkmate' });
      expect(server.emit).toHaveBeenCalledWith(
        'gameEvent',
        expect.objectContaining({
          result: { winner: 'b', reason: 'checkmate' },
        }),
      );
    });

    it('rejects moves once the game is over', async () => {
      await foolsMate();
      const fen = games[GAME].fen;

      await move(alice, { from: 'a2', to: 'a3' });

      expect(games[GAME].fen).toBe(fen);
      expect(lastEmit(alice, 'invalidMove')).toEqual(
        expect.objectContaining({ reason: 'game is over' }),
      );
    });

    it('reports no result while the game is in progress', async () => {
      await move(alice, { from: 'e2', to: 'e4' });
      expect(games[GAME].result).toBeUndefined();
    });
  });

  describe('onResign', () => {
    const resign = (client: MockSocket, body: unknown = { gameId: GAME }) =>
      gateway.onResign(body, client as unknown as Socket);

    it('ends the game as a win for the opponent', async () => {
      const alice = createClient('a');
      const bob = createClient('b');
      await join(alice, 'Alice', { preferredColor: 'white' });
      await join(bob, 'Bob');
      server.emit.mockClear();

      await resign(bob);

      expect(games[GAME].result).toEqual({
        winner: 'w',
        reason: 'resignation',
      });
      expect(games[GAME].save).toHaveBeenCalled();
      expect(server.in).toHaveBeenCalledWith(GAME);
      expect(server.emit).toHaveBeenCalledWith(
        'gameEvent',
        expect.objectContaining({
          result: { winner: 'w', reason: 'resignation' },
        }),
      );
    });

    it('refuses a resignation from a spectator', async () => {
      await join(createClient('a'), 'Alice');
      await join(createClient('b'), 'Bob');
      const carol = createClient('c');
      await join(carol, 'Carol');

      await resign(carol);

      expect(games[GAME].result).toBeUndefined();
      expect(lastEmit(carol, 'invalidRequest')).toEqual({
        event: 'resign',
        reason: 'not a player in this game',
      });
    });

    it('refuses a resignation before an opponent has joined', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');

      await resign(alice);

      expect(games[GAME].result).toBeUndefined();
      expect(lastEmit(alice, 'invalidRequest')).toEqual({
        event: 'resign',
        reason: 'no opponent yet',
      });
    });

    it('refuses a resignation once the game is over', async () => {
      const alice = createClient('a');
      const bob = createClient('b');
      await join(alice, 'Alice');
      await join(bob, 'Bob');
      await resign(bob);

      await resign(alice);

      expect(games[GAME].result).toEqual({
        winner: 'w',
        reason: 'resignation',
      });
      expect(lastEmit(alice, 'invalidRequest')).toEqual({
        event: 'resign',
        reason: 'game is over',
      });
    });

    it('rejects a malformed request without a lookup', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      gameModel.findOne.mockClear();

      await resign(alice, { gameId: { $ne: '' } });

      expect(gameModel.findOne).not.toHaveBeenCalled();
      expect(lastEmit(alice, 'invalidRequest')).toEqual({ event: 'resign' });
    });
  });

  describe('leaving', () => {
    it('leaves the room', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      gateway.onLeaveGame({ gameId: GAME }, alice as unknown as Socket);

      expect(alice.leave).toHaveBeenCalledWith(GAME);
    });

    it('ignores a malformed leave request', () => {
      const alice = createClient('a');
      gateway.onLeaveGame({ gameId: { $ne: '' } }, alice as unknown as Socket);

      expect(alice.leave).not.toHaveBeenCalled();
      expect(lastEmit(alice, 'invalidRequest')).toEqual({
        event: 'leaveGame',
      });
    });

    it('notifies open-game lists when a seated player disconnects', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      server.emit.mockClear();

      gateway.handleDisconnect(alice as unknown as Socket);

      expect(server.emit).toHaveBeenCalledWith('openGamesChanged');
    });

    it('stays quiet when a socket without a seat disconnects', () => {
      gateway.handleDisconnect(createClient('x') as unknown as Socket);
      expect(server.emit).not.toHaveBeenCalled();
    });
  });

  describe('onMakeMove', () => {
    let alice: MockSocket;
    let bob: MockSocket;

    beforeEach(async () => {
      alice = createClient('a');
      bob = createClient('b');
      await join(alice, 'Alice', { preferredColor: 'white' });
      await join(bob, 'Bob');
      server.emit.mockClear();
      gameModel.findOne.mockClear();
    });

    it('applies a legal move, persists it and broadcasts the new state', async () => {
      await move(alice, { from: 'e2', to: 'e4' });

      expect(games[GAME].fen).toBe(AFTER_E4_FEN);
      expect(games[GAME].history).toHaveLength(1);
      expect(games[GAME].history[0]).toMatchObject({ san: 'e4' });
      expect(games[GAME].save).toHaveBeenCalled();
      expect(server.in).toHaveBeenCalledWith(GAME);
      expect(server.emit).toHaveBeenCalledWith(
        'gameEvent',
        expect.objectContaining({ gameId: GAME, fen: AFTER_E4_FEN }),
      );
    });

    it('rejects an illegal move without throwing', async () => {
      await expect(
        move(alice, { from: 'e2', to: 'e5' }),
      ).resolves.toBeUndefined();

      expect(games[GAME].fen).toBe(START_FEN);
      expect(server.emit).not.toHaveBeenCalled();
      expect(lastEmit(alice, 'invalidMove')).toEqual(
        expect.objectContaining({ gameId: GAME, reason: 'illegal move' }),
      );
    });

    it('rejects a move made out of turn', async () => {
      await move(bob, { from: 'e7', to: 'e5' });

      expect(games[GAME].fen).toBe(START_FEN);
      expect(lastEmit(bob, 'invalidMove')).toEqual(
        expect.objectContaining({ reason: 'not your turn' }),
      );
    });

    it('rejects a move from a spectator', async () => {
      const carol = createClient('c');
      await join(carol, 'Carol');
      await move(carol, { from: 'e2', to: 'e4' });

      expect(games[GAME].fen).toBe(START_FEN);
      expect(lastEmit(carol, 'invalidMove')).toEqual(
        expect.objectContaining({ reason: 'not a player in this game' }),
      );
    });

    it('rejects a move for a game the socket has not joined', async () => {
      await move(alice, { from: 'e2', to: 'e4' }, OTHER);

      expect(lastEmit(alice, 'invalidMove')).toEqual(
        expect.objectContaining({ reason: 'not a player in this game' }),
      );
    });

    it.each([
      ['a SAN string', 'e4'],
      ['an off-board square', { from: 'e2', to: 'e9' }],
      ['an operator object', { from: { $ne: '' }, to: 'e4' }],
    ])(
      'rejects %s as a malformed request without a lookup',
      async (_label, m) => {
        await move(alice, m);

        expect(gameModel.findOne).not.toHaveBeenCalled();
        expect(lastEmit(alice, 'invalidRequest')).toEqual({
          event: 'makeMove',
        });
      },
    );

    it('sends the authoritative state back to a rejected client', async () => {
      await move(bob, { from: 'e7', to: 'e5' });

      expect(lastEmit(bob, 'gameEvent')).toEqual(
        expect.objectContaining({ gameId: GAME, fen: START_FEN }),
      );
    });

    it('rejects a move once the game has expired from the database', async () => {
      delete games[GAME];
      await move(alice, { from: 'e2', to: 'e4' });

      expect(lastEmit(alice, 'invalidMove')).toEqual(
        expect.objectContaining({ reason: 'game not found' }),
      );
    });

    it('rejects a resignation once the game has expired from the database', async () => {
      delete games[GAME];
      await gateway.onResign({ gameId: GAME }, bob as unknown as Socket);

      expect(lastEmit(bob, 'invalidRequest')).toEqual({
        event: 'resign',
        reason: 'game not found',
      });
    });

    it('lets players alternate turns', async () => {
      await move(alice, { from: 'e2', to: 'e4' });
      await move(bob, { from: 'e7', to: 'e5' });

      expect(games[GAME].history.map((m: any) => m.san)).toEqual(['e4', 'e5']);
    });
  });
});
