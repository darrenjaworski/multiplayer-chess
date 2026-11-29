import { useEffect } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useJoinGame } from "../../hooks/useJoinGame";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  getGameId,
  getIsOnlineGame,
  startOnlineGame,
} from "../../state-management/slices/game";
import { GameBoard } from "../components/GameBoard";

interface OnlineGameState {
  playerName?: string;
  preferredColor?: "white" | "black";
}

/** /games/:id: joins the online game in the URL and shows its board. */
export const OnlineGame = () => {
  const { id = "" } = useParams();
  const { playerName, preferredColor } =
    (useLocation().state as OnlineGameState | null) ?? {};
  const dispatch = useAppDispatch();
  const gameId = useAppSelector(getGameId);
  const isOnline = useAppSelector(getIsOnlineGame);

  useEffect(() => {
    if (id !== gameId || !isOnline) dispatch(startOnlineGame(id));
  }, [id, gameId, isOnline, dispatch]);

  const { notFound } = useJoinGame({
    gameId: id,
    playerName: playerName ?? "Anonymous",
    preferredColor,
  });

  if (notFound) {
    return (
      <>
        <h1>Game not found</h1>
        <Link to="/games">Find an open game</Link>
      </>
    );
  }

  return <GameBoard />;
};
