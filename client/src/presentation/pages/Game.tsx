import styled from "@emotion/styled";
import { useEffect } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useJoinGame } from "../../hooks/useJoinGame";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  GameTypes,
  getGameId,
  getGameType,
  getIsOnlineGame,
  getPlayers,
  startOnlineGame,
} from "../../state-management/slices/game";
import { Chessboard } from "../components/Chessboard";
import { GamePlayer } from "../components/GamePlayer";
import { GameTicker } from "../components/GameTicker";

const GameScreen = styled.div`
  height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  z-index: 0;
  row-gap: 0.5rem;
`;

export const Game = () => {
  const gameType = useAppSelector(getGameType);
  const players = useAppSelector(getPlayers);
  const gameId = useAppSelector(getGameId);
  const isOnline = useAppSelector(getIsOnlineGame);
  const dispatch = useAppDispatch();
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  // Get playerName and preferredColor from location state (passed from Start page)
  const playerName = location.state?.playerName;
  const preferredColor = location.state?.preferredColor;

  useJoinGame({
    gameId: id ?? gameId,
    playerName: playerName ?? "Anonymous",
    preferredColor: preferredColor,
  });

  const bottomPlayer = players[0];
  const topPlayer = players[1];

  const isLocalPlay = location.pathname === "/game/local/play";

  useEffect(() => {
    if (isLocalPlay) {
      if (!players[0]?.username || !players[1]?.username) {
        navigate("/game/local", { replace: true });
      }
      return;
    }
    // Bare /game: give the current game a shareable URL.
    if (!id) {
      navigate(`/game/${gameId}`, { replace: true });
      return;
    }
    // Entering an online game by URL resets the board for that game id.
    if (id !== gameId || !isOnline) {
      dispatch(startOnlineGame(id));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLocalPlay, players, id, gameId, isOnline]);

  // Undo and forfeit only change local state, so the server cannot apply them.
  const controlsEnabled = !isOnline;

  return (
    <GameScreen data-testid="game">
      <GameTicker />
      <GamePlayer
        player={topPlayer}
        isPlayable={gameType === GameTypes.humanVsHumanLocal}
      />
      <Chessboard
        boardOrientation={bottomPlayer.color === "b" ? "black" : "white"}
      />
      <GamePlayer player={bottomPlayer} isPlayable={controlsEnabled} />
    </GameScreen>
  );
};
