import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Server, Socket } from 'socket.io';
import { Game } from '../schemas/game.schema';
import { Gateway } from './gateway';

const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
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

const createGameDoc = (overrides: Record<string, any> = {}) => {
  const doc: any = {
    gameId: 'g1',
    fen: START_FEN,
    history: [],
    whitePlayer: undefined,
    blackPlayer: undefined,
    save: jest.fn().mockResolvedValue(true),
    ...overrides,
  };
  return doc;
};

describe('Gateway', () => {
  let gateway: Gateway;
  let server: { in: jest.Mock; emit: jest.Mock };
  let gameModelMock: any;
  let games: Record<string, any>;

  beforeEach(async () => {
    games = {};

    // Behaves like a Mongoose model: `new Model(data)` and `Model.findOne()`.
    gameModelMock = jest.fn().mockImplementation((data) => {
      const doc = createGameDoc(data);
      doc.save = jest.fn().mockImplementation(async () => {
        games[doc.gameId] = doc;
        return doc;
      });
      return doc;
    });
    gameModelMock.findOne = jest
      .fn()
      .mockImplementation(async ({ gameId }) => games[gameId] ?? null);

    server = {
      in: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        Gateway,
        { provide: getModelToken(Game.name), useValue: gameModelMock },
      ],
    }).compile();

    gateway = module.get<Gateway>(Gateway);
    gateway.server = server as unknown as Server;
  });

  const join = (
    client: MockSocket,
    playerName: string,
    preferredColor?: 'white' | 'black',
    gameId = 'g1',
  ) =>
    gateway.onJoinGame(
      { gameId, playerName, preferredColor },
      client as unknown as Socket,
    );

  const move = (client: MockSocket, m: any, gameId = 'g1') =>
    gateway.onMakeMove({ gameId, move: m }, client as unknown as Socket);

  describe('onJoinGame', () => {
    it('creates a new game at the starting position', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');

      expect(games.g1).toBeDefined();
      expect(games.g1.fen).toBe(START_FEN);
      expect(alice.join).toHaveBeenCalledWith('g1');
    });

    it('seats the first player as white when there is no preference', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');

      expect(games.g1.whitePlayer).toBe('Alice');
      expect(alice.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: 'w',
      });
    });

    it('honours a preference for black', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice', 'black');

      expect(games.g1.blackPlayer).toBe('Alice');
      expect(games.g1.whitePlayer).toBeUndefined();
      expect(alice.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: 'b',
      });
    });

    it('seats the second player in the remaining color', async () => {
      await join(createClient('a'), 'Alice', 'black');
      const bob = createClient('b');
      await join(bob, 'Bob', 'black');

      expect(games.g1.whitePlayer).toBe('Bob');
      expect(bob.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: 'w',
      });
    });

    it('makes a third player a spectator', async () => {
      await join(createClient('a'), 'Alice');
      await join(createClient('b'), 'Bob');
      const carol = createClient('c');
      await join(carol, 'Carol');

      expect(games.g1.whitePlayer).toBe('Alice');
      expect(games.g1.blackPlayer).toBe('Bob');
      expect(carol.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: null,
      });
    });

    it('gives a reconnecting player their seat back', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      await join(createClient('b'), 'Bob');
      gateway.handleDisconnect(alice as unknown as Socket);

      const aliceAgain = createClient('a2');
      await join(aliceAgain, 'Alice', 'black');

      expect(aliceAgain.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: 'w',
      });
    });

    it('does not hand a connected player’s seat to someone with the same name', async () => {
      await join(createClient('a'), 'Anonymous');
      const impostor = createClient('b');
      await join(impostor, 'Anonymous');

      expect(impostor.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: 'b',
      });
    });

    it('broadcasts the game state to the room', async () => {
      await join(createClient('a'), 'Alice');

      expect(server.in).toHaveBeenCalledWith('g1');
      expect(server.emit).toHaveBeenCalledWith('gameEvent', {
        gameId: 'g1',
        fen: START_FEN,
        history: [],
        whitePlayer: 'Alice',
        blackPlayer: undefined,
      });
    });
  });

  describe('onLeaveGame', () => {
    it('leaves the room and frees the seat for reclaiming', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      gateway.onLeaveGame({ gameId: 'g1' }, alice as unknown as Socket);

      expect(alice.leave).toHaveBeenCalledWith('g1');

      const aliceAgain = createClient('a2');
      await join(aliceAgain, 'Alice');
      expect(aliceAgain.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: 'w',
      });
    });
  });

  describe('onMakeMove', () => {
    let alice: MockSocket;
    let bob: MockSocket;

    beforeEach(async () => {
      alice = createClient('a');
      bob = createClient('b');
      await join(alice, 'Alice', 'white');
      await join(bob, 'Bob');
      server.emit.mockClear();
    });

    it('applies a legal move, persists it and broadcasts the new state', async () => {
      await move(alice, { from: 'e2', to: 'e4' });

      expect(games.g1.fen).toBe(AFTER_E4_FEN);
      expect(games.g1.history).toHaveLength(1);
      expect(games.g1.history[0]).toMatchObject({ san: 'e4' });
      expect(games.g1.save).toHaveBeenCalled();
      expect(server.in).toHaveBeenCalledWith('g1');
      expect(server.emit).toHaveBeenCalledWith(
        'gameEvent',
        expect.objectContaining({ gameId: 'g1', fen: AFTER_E4_FEN }),
      );
    });

    it('rejects an illegal move without throwing', async () => {
      await expect(
        move(alice, { from: 'e2', to: 'e5' }),
      ).resolves.toBeUndefined();

      expect(games.g1.fen).toBe(START_FEN);
      expect(server.emit).not.toHaveBeenCalled();
      expect(alice.emit).toHaveBeenCalledWith(
        'invalidMove',
        expect.objectContaining({ gameId: 'g1', reason: 'illegal move' }),
      );
    });

    it('rejects a move made out of turn', async () => {
      await move(bob, { from: 'e7', to: 'e5' });

      expect(games.g1.fen).toBe(START_FEN);
      expect(bob.emit).toHaveBeenCalledWith(
        'invalidMove',
        expect.objectContaining({ reason: 'not your turn' }),
      );
    });

    it('rejects a move from a spectator', async () => {
      const carol = createClient('c');
      await join(carol, 'Carol');
      await move(carol, { from: 'e2', to: 'e4' });

      expect(games.g1.fen).toBe(START_FEN);
      expect(carol.emit).toHaveBeenCalledWith(
        'invalidMove',
        expect.objectContaining({ reason: 'not a player in this game' }),
      );
    });

    it('rejects a move for a game the socket has not joined', async () => {
      await move(alice, { from: 'e2', to: 'e4' }, 'other-game');

      expect(alice.emit).toHaveBeenCalledWith(
        'invalidMove',
        expect.objectContaining({ reason: 'not a player in this game' }),
      );
    });

    it('sends the authoritative state back to a rejected client', async () => {
      await move(bob, { from: 'e7', to: 'e5' });

      expect(bob.emit).toHaveBeenCalledWith(
        'gameEvent',
        expect.objectContaining({ gameId: 'g1', fen: START_FEN }),
      );
    });

    it('lets players alternate turns', async () => {
      await move(alice, { from: 'e2', to: 'e4' });
      await move(bob, { from: 'e7', to: 'e5' });

      expect(games.g1.history.map((m: any) => m.san)).toEqual(['e4', 'e5']);
    });
  });

  it('no longer accepts unvalidated full-state game updates', () => {
    expect((gateway as any).onGameUpdate).toBeUndefined();
  });
});
