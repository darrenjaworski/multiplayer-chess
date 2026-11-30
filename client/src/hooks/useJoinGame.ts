import { useEffect, useState } from "react";
import { socket } from "../providers/socket";
import { getSeatToken } from "../storage/player";
import { useAppSelector } from "../state-management/hooks";
import { getIsOnlineGame } from "../state-management/slices/game";
import { SocketEvents } from "../state-management/slices/gameSockets";

interface JoinGameOptions {
  gameId: string;
  playerName: string;
  preferredColor?: "white" | "black";
}

/**
 * Joins the online game's room for as long as the component is mounted, and
 * rejoins after a reconnect. Sending this browser's seat token for the game
 * gets a returning player their seat back.
 * `notFound` turns true if the server has no game with this id.
 */
export function useJoinGame({
  gameId,
  playerName,
  preferredColor,
}: JoinGameOptions) {
  const isOnline = useAppSelector(getIsOnlineGame);
  // The id the server reported missing, so a new gameId starts out found.
  const [missingGameId, setMissingGameId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOnline) return;

    const join = () => {
      const seatToken = getSeatToken(gameId);
      socket.emit(SocketEvents.joinGame, {
        gameId,
        playerName,
        preferredColor,
        ...(seatToken ? { seatToken } : {}),
      });
    };
    const onNotFound = (event: { gameId: string }) => {
      if (event.gameId === gameId) setMissingGameId(gameId);
    };

    socket.on(SocketEvents.gameNotFound, onNotFound);
    socket.on("connect", join);
    join();

    return () => {
      socket.off(SocketEvents.gameNotFound, onNotFound);
      socket.off("connect", join);
      socket.emit(SocketEvents.leaveGame, { gameId });
    };
  }, [gameId, playerName, preferredColor, isOnline]);

  return { notFound: missingGameId === gameId };
}
