import { SeatedGame, SeatsService } from './seats.service';

const game = (overrides: Partial<SeatedGame> = {}): SeatedGame => ({
  gameId: 'g1',
  ...overrides,
});

describe('SeatsService', () => {
  let seats: SeatsService;

  beforeEach(() => {
    seats = new SeatsService();
  });

  describe('take', () => {
    it('seats the first player as white and issues a seat token', () => {
      const g = game();
      const seat = seats.take('a', g, 'Alice');

      expect(seat.color).toBe('w');
      expect(seat.seatToken).toEqual(expect.any(String));
      expect(g.whitePlayer).toBe('Alice');
    });

    it('stores only a hash of the token on the game', () => {
      const g = game();
      const { seatToken } = seats.take('a', g, 'Alice');

      expect(g.whiteSeatToken).toEqual(expect.any(String));
      expect(g.whiteSeatToken).not.toBe(seatToken);
    });

    it('issues a different token for every seat', () => {
      const g = game();
      const white = seats.take('a', g, 'Alice');
      const black = seats.take('b', g, 'Bob');
      expect(white.seatToken).not.toBe(black.seatToken);
    });

    it('honours a preference for black', () => {
      const g = game();
      expect(seats.take('a', g, 'Alice', 'black').color).toBe('b');
      expect(g.blackPlayer).toBe('Alice');
      expect(g.whitePlayer).toBeUndefined();
    });

    it('seats the second player in the remaining color', () => {
      const g = game();
      seats.take('a', g, 'Alice', 'black');
      expect(seats.take('b', g, 'Bob', 'black').color).toBe('w');
    });

    it('makes a third player a spectator without a token', () => {
      const g = game();
      seats.take('a', g, 'Alice');
      seats.take('b', g, 'Bob');
      expect(seats.take('c', g, 'Carol')).toEqual({ color: null });
    });

    it('gives the seat back to whoever presents its token', () => {
      const g = game();
      const { seatToken } = seats.take('a', g, 'Alice');
      seats.take('b', g, 'Bob');
      seats.release('a');

      const back = seats.take('a2', g, 'Alice', 'black', seatToken);

      expect(back).toEqual({ color: 'w' });
      expect(g.whitePlayer).toBe('Alice');
    });

    it('does not give a seat back to a matching name without its token', () => {
      const g = game();
      seats.take('a', g, 'Alice');
      seats.take('b', g, 'Bob');
      seats.release('a');

      expect(seats.take('x', g, 'Alice').color).toBeNull();
    });

    it('treats an unknown token like a new player', () => {
      const g = game();
      seats.take('a', g, 'Alice');
      expect(seats.take('b', g, 'Bob', undefined, 'forged').color).toBe('b');
    });

    it('does not accept a token issued for another game', () => {
      const other = game({ gameId: 'g2' });
      const { seatToken } = seats.take('a', other, 'Alice');

      const g = game();
      seats.take('b', g, 'Bob');
      seats.take('c', g, 'Carol');

      expect(seats.take('a2', g, 'Alice', undefined, seatToken).color).toBe(
        null,
      );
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

    it('never exposes seat tokens', () => {
      seats.take('a', game(), 'Alice');
      expect(Object.keys(seats.openGames()[0])).toEqual([
        'gameId',
        'whitePlayer',
        'blackPlayer',
      ]);
    });
  });
});
