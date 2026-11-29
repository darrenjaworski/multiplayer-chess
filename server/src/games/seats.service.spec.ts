import { GameSummary, SeatsService } from './seats.service';

const game = (overrides: Partial<GameSummary> = {}): GameSummary => ({
  gameId: 'g1',
  ...overrides,
});

describe('SeatsService', () => {
  let seats: SeatsService;

  beforeEach(() => {
    seats = new SeatsService();
  });

  describe('take', () => {
    it('seats the first player as white when there is no preference', () => {
      const g = game();
      expect(seats.take('a', g, 'Alice')).toBe('w');
      expect(g.whitePlayer).toBe('Alice');
    });

    it('honours a preference for black', () => {
      const g = game();
      expect(seats.take('a', g, 'Alice', 'black')).toBe('b');
      expect(g.blackPlayer).toBe('Alice');
      expect(g.whitePlayer).toBeUndefined();
    });

    it('seats the second player in the remaining color', () => {
      const g = game();
      seats.take('a', g, 'Alice', 'black');
      expect(seats.take('b', g, 'Bob', 'black')).toBe('w');
    });

    it('makes a third player a spectator', () => {
      const g = game();
      seats.take('a', g, 'Alice');
      seats.take('b', g, 'Bob');
      expect(seats.take('c', g, 'Carol')).toBeNull();
    });

    it('gives a reconnecting player their seat back', () => {
      const g = game();
      seats.take('a', g, 'Alice');
      seats.take('b', g, 'Bob');
      seats.release('a');

      expect(seats.take('a2', g, 'Alice', 'black')).toBe('w');
    });

    it('does not hand a connected player’s seat to someone with the same name', () => {
      const g = game();
      seats.take('a', g, 'Anonymous');
      expect(seats.take('b', g, 'Anonymous')).toBe('b');
    });
  });

  describe('seatOf and release', () => {
    it('reports the seat a socket holds until it is released', () => {
      seats.take('a', game(), 'Alice');
      expect(seats.seatOf('a')).toEqual({ gameId: 'g1', color: 'w' });

      expect(seats.release('a')).toEqual({ gameId: 'g1', color: 'w' });
      expect(seats.seatOf('a')).toBeUndefined();
    });

    it('returns undefined when releasing a socket without a seat', () => {
      expect(seats.release('nobody')).toBeUndefined();
    });
  });

  describe('openGames', () => {
    it('lists a game whose only player is connected', () => {
      seats.take('a', game(), 'Alice', 'black');
      expect(seats.openGames()).toEqual([
        { gameId: 'g1', whitePlayer: undefined, blackPlayer: 'Alice' },
      ]);
    });

    it('does not list a full game', () => {
      const g = game();
      seats.take('a', g, 'Alice');
      seats.take('b', g, 'Bob');
      expect(seats.openGames()).toEqual([]);
    });

    it('does not list a game whose waiting player is gone', () => {
      seats.take('a', game(), 'Alice');
      seats.release('a');
      expect(seats.openGames()).toEqual([]);
    });

    it('does not count spectators as waiting players', () => {
      const g1 = game();
      seats.take('a', g1, 'Alice');
      seats.take('b', g1, 'Bob');
      seats.take('c', g1, 'Carol');
      seats.take('d', game({ gameId: 'g2' }), 'Dave');

      expect(seats.openGames().map((g) => g.gameId)).toEqual(['g2']);
    });
  });
});
