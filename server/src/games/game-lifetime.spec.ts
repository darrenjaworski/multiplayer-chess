import { GameSchema } from '../schemas/game.schema';
import {
  IDLE_GAME_TTL_MS,
  UNCLAIMED_GAME_TTL_MS,
  activeGameExpiry,
  unclaimedGameExpiry,
} from './game-lifetime';

const NOW = Date.parse('2026-11-29T12:00:00Z');

describe('game lifetime', () => {
  beforeEach(() => jest.spyOn(Date, 'now').mockReturnValue(NOW));
  afterEach(() => jest.restoreAllMocks());

  it('gives a game nobody has joined one hour', () => {
    expect(UNCLAIMED_GAME_TTL_MS).toBe(60 * 60 * 1000);
    expect(unclaimedGameExpiry()).toEqual(
      new Date(NOW + UNCLAIMED_GAME_TTL_MS),
    );
  });

  it('gives an active game seven days from its latest activity', () => {
    expect(IDLE_GAME_TTL_MS).toBe(7 * 24 * 60 * 60 * 1000);
    expect(activeGameExpiry()).toEqual(new Date(NOW + IDLE_GAME_TTL_MS));
  });

  it('has MongoDB delete a game once its expiry passes (TTL index)', () => {
    expect(GameSchema.indexes()).toContainEqual([
      { expiresAt: 1 },
      expect.objectContaining({ expireAfterSeconds: 0 }),
    ]);
  });
});
