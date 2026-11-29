import type { Color } from "chess.js";
import { useEffect, useState } from "react";
import { fetchOpenGames, GameSummary } from "../api/games";
import { socket } from "../providers/socket";
import { SocketEvents } from "../state-management/slices/gameSockets";

/** A game with one connected player waiting for an opponent. */
export interface OpenGame {
  gameId: string;
  playerName: string;
  /** The color a joining player would take. */
  openColor: Color;
}

const toOpenGame = (game: GameSummary): OpenGame => ({
  gameId: game.gameId,
  playerName: (game.whitePlayer ?? game.blackPlayer)!,
  openColor: game.whitePlayer ? "b" : "w",
});

/**
 * Live list of games waiting for an opponent. Loads GET /games?status=open and
 * refetches whenever the server pushes openGamesChanged. `games` is null until
 * the first response.
 */
export function useOpenGames() {
  const [games, setGames] = useState<OpenGame[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      fetchOpenGames()
        .then((list) => {
          if (!active) return;
          setGames(list.map(toOpenGame));
          setError(false);
        })
        .catch(() => {
          if (active) setError(true);
        });

    load();
    socket.on(SocketEvents.openGamesChanged, load);
    socket.on("connect", load);

    return () => {
      active = false;
      socket.off(SocketEvents.openGamesChanged, load);
      socket.off("connect", load);
    };
  }, []);

  return { games, error };
}
