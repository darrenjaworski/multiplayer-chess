/**
 * Limits the client shares with the server. contract/contract.json is the
 * source of truth; src/contract/__tests__/contract.test.tsx fails if these drift.
 */

/** Longest player name the server accepts. */
export const MAX_NAME_LENGTH = 30;
