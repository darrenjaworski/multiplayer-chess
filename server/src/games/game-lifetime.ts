/**
 * How long games live in the database. Every game carries an `expiresAt`
 * date, and a TTL index on it (see game.schema.ts) has MongoDB delete the
 * game once that date passes, whether or not this server is running.
 */

/** A created game that nobody sits down in is deleted after an hour. */
export const UNCLAIMED_GAME_TTL_MS = 60 * 60 * 1000;

/** Otherwise a game lives for a week after its latest seat or move. */
export const IDLE_GAME_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const unclaimedGameExpiry = () =>
  new Date(Date.now() + UNCLAIMED_GAME_TTL_MS);

export const activeGameExpiry = () => new Date(Date.now() + IDLE_GAME_TTL_MS);
