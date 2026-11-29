import { useEffect, useState } from "react";
import { socket } from "../providers/socket";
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
 * rejoins after a reconnect. The server gives a returning name its seat back.
 * `notFound` turns true if the server has no game with this id.
 */
export function useJoinGame({
  gameId,
  playerName,
  preferredColor,
}: JoinGameOptions) {
  const isOnline = useAppSelector(getIsOnlineGame);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!isOnline) return;
    setNotFound(false);

    const join = () =>
      socket.emit(SocketEvents.joinGame, {
        gameId,
        playerName,
        preferredColor,
      });
    const onNotFound = (event: { gameId: string }) => {
      if (event.gameId === gameId) setNotFound(true);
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

  return { notFound };
}
