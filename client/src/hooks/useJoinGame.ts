import { useEffect } from "react";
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
 */
export function useJoinGame({
  gameId,
  playerName,
  preferredColor,
}: JoinGameOptions) {
  const isOnline = useAppSelector(getIsOnlineGame);

  useEffect(() => {
    if (!isOnline) return;

    const join = () =>
      socket.emit(SocketEvents.joinGame, {
        gameId,
        playerName,
        preferredColor,
      });

    join();
    socket.on("connect", join);

    return () => {
      socket.off("connect", join);
      socket.emit(SocketEvents.leaveGame, { gameId });
    };
  }, [gameId, playerName, preferredColor, isOnline]);
}
