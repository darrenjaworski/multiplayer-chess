import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Server, Socket } from 'socket.io';
import { Game } from '../schemas/game.schema';
import { START_FEN } from './game-state';
import { Gateway } from './gateway';
import { SeatsService } from './seats.service';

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

describe('Gateway', () => {
  let gateway: Gateway;
  let server: { in: jest.Mock; emit: jest.Mock };
  let games: Record<string, any>;

  /** Stores a game the way POST /games would. */
  const seed = (gameId = 'g1') => {
    const doc: any = { gameId, fen: START_FEN, history: [] };
    doc.save = jest.fn().mockResolvedValue(doc);
    games[gameId] = doc;
    return doc;
  };

  beforeEach(async () => {
    games = {};
    const gameModel = {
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
    it('seats the player, persists the name and tells them their color', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice', 'black');

      expect(games.g1.blackPlayer).toBe('Alice');
      expect(games.g1.save).toHaveBeenCalled();
      expect(alice.join).toHaveBeenCalledWith('g1');
      expect(alice.emit).toHaveBeenCalledWith('playerAssigned', {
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

    it('tells the client when the game does not exist', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice', undefined, 'missing');

      expect(alice.emit).toHaveBeenCalledWith('gameNotFound', {
        gameId: 'missing',
      });
      expect(alice.join).not.toHaveBeenCalled();
      expect(games.missing).toBeUndefined();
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

  describe('leaving', () => {
    it('leaves the room and frees the seat for reclaiming', async () => {
      const alice = createClient('a');
      await join(alice, 'Alice');
      gateway.onLeaveGame({ gameId: 'g1' }, alice as unknown as Socket);

      expect(alice.leave).toHaveBeenCalledWith('g1');

      const aliceAgain = createClient('a2');
      await join(aliceAgain, 'Alice', 'black');
      expect(aliceAgain.emit).toHaveBeenCalledWith('playerAssigned', {
        gameId: 'g1',
        color: 'w',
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
});
