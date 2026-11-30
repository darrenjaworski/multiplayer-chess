import { MAX_NAME_LENGTH } from '../../../contract/contract';
import {
  isGameId,
  parseJoinGame,
  parseGameRef,
  parseMakeMove,
} from './validation';

const ID = '3c6012dd-8a8a-478c-ad93-d869a3bdf778';

describe('validation', () => {
  describe('isGameId', () => {
    it('accepts a UUID', () => {
      expect(isGameId(ID)).toBe(true);
    });

    it.each([
      ['a short string', 'g1'],
      ['a query operator object', { $ne: '' }],
      ['a number', 42],
      ['undefined', undefined],
    ])('rejects %s', (_label, value) => {
      expect(isGameId(value)).toBe(false);
    });
  });

  describe('parseJoinGame', () => {
    it('accepts a valid join and trims the name', () => {
      expect(
        parseJoinGame({
          gameId: ID,
          playerName: '  Alice ',
          preferredColor: 'black',
          seatToken: 'tok',
        }),
      ).toEqual({
        gameId: ID,
        playerName: 'Alice',
        preferredColor: 'black',
        seatToken: 'tok',
      });
    });

    it('allows a missing color and token', () => {
      expect(parseJoinGame({ gameId: ID, playerName: 'Alice' })).toEqual({
        gameId: ID,
        playerName: 'Alice',
      });
    });

    it.each([
      ['a non-object body', 'hello'],
      [
        'an operator object as gameId',
        { gameId: { $ne: '' }, playerName: 'A' },
      ],
      ['a blank name', { gameId: ID, playerName: '   ' }],
      ['a non-string name', { gameId: ID, playerName: { $gt: '' } }],
      [
        'an over-long name',
        { gameId: ID, playerName: 'x'.repeat(MAX_NAME_LENGTH + 1) },
      ],
      [
        'an unknown color',
        { gameId: ID, playerName: 'A', preferredColor: 'green' },
      ],
      [
        'a non-string token',
        { gameId: ID, playerName: 'A', seatToken: { $ne: null } },
      ],
      [
        'an over-long token',
        { gameId: ID, playerName: 'A', seatToken: 'x'.repeat(200) },
      ],
    ])('rejects %s', (_label, body) => {
      expect(parseJoinGame(body)).toBeNull();
    });
  });

  describe('parseMakeMove', () => {
    it('accepts a move with optional promotion', () => {
      expect(
        parseMakeMove({
          gameId: ID,
          move: { from: 'b7', to: 'a8', promotion: 'q' },
        }),
      ).toEqual({ gameId: ID, move: { from: 'b7', to: 'a8', promotion: 'q' } });
    });

    it('drops fields that are not part of a move', () => {
      expect(
        parseMakeMove({
          gameId: ID,
          move: { from: 'e2', to: 'e4', extra: 'x' },
        }),
      ).toEqual({ gameId: ID, move: { from: 'e2', to: 'e4' } });
    });

    it.each([
      ['a SAN string instead of squares', { gameId: ID, move: 'e4' }],
      ['an off-board square', { gameId: ID, move: { from: 'e2', to: 'e9' } }],
      [
        'an unknown promotion',
        { gameId: ID, move: { from: 'b7', to: 'a8', promotion: 'k' } },
      ],
      ['a bad game id', { gameId: 'g1', move: { from: 'e2', to: 'e4' } }],
    ])('rejects %s', (_label, body) => {
      expect(parseMakeMove(body)).toBeNull();
    });
  });

  describe('parseGameRef (leaveGame, resign)', () => {
    it('accepts a valid game id', () => {
      expect(parseGameRef({ gameId: ID })).toEqual({ gameId: ID });
    });

    it('rejects anything else', () => {
      expect(parseGameRef({ gameId: { $ne: '' } })).toBeNull();
    });
  });
});
