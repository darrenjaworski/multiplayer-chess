/**
 * What this browser remembers about its player: their name, and the seat
 * token for each online game they sat down in. The token is how the server
 * gives a seat back after a reload or reconnect. Storage can be unavailable
 * (private modes, blocked site data), so every access is guarded.
 */

const NAME_KEY = "playerName";
const seatKey = (gameId: string) => `seatToken:${gameId}`;

function read(key: string): string | undefined {
  try {
    return localStorage.getItem(key) ?? undefined;
  } catch {
    return undefined;
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Not persisted; the app still works for this session.
  }
}

export const getPlayerName = () => read(NAME_KEY) ?? "";
export const setPlayerName = (name: string) => write(NAME_KEY, name);

export const getSeatToken = (gameId: string) => read(seatKey(gameId));
export const setSeatToken = (gameId: string, token: string) =>
  write(seatKey(gameId), token);
