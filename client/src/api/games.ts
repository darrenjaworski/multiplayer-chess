/** REST client for the server's /games resource. */

/** Who sits where in a game, as returned by GET /games. */
export interface GameSummary {
  gameId: string;
  whitePlayer?: string;
  blackPlayer?: string;
}

const serverUrl = (import.meta as any).env.VITE_WEBSOCKETS_URL ?? "";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${serverUrl}${path}`, init);
  if (!response.ok) {
    throw new Error(
      `${init?.method ?? "GET"} ${path} failed: ${response.status}`,
    );
  }
  return response.json();
}

/** GET /games?status=open: games with one connected player waiting. */
export const fetchOpenGames = () =>
  request<GameSummary[]>("/games?status=open");

/** POST /games: creates an empty game; the server picks its id. */
export const createGame = () =>
  request<GameSummary>("/games", { method: "POST" });
