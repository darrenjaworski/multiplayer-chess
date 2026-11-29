import styled from "@emotion/styled";
import { useAppSelector } from "../../state-management/hooks";
import {
  GameTypes,
  getGameType,
  getIsOnlineGame,
  getPlayers,
} from "../../state-management/slices/game";
import { Chessboard } from "./Chessboard";
import { GamePlayer } from "./GamePlayer";
import { GameTicker } from "./GameTicker";

const GameScreen = styled.div`
  height: 100vh;
  display: flex;
  flex-direction: column;
  justify-content: center;
  z-index: 0;
  row-gap: 0.5rem;
`;

/** The board with a player line above and below it. Used by local and online games. */
export const GameBoard = () => {
  const gameType = useAppSelector(getGameType);
  const isOnline = useAppSelector(getIsOnlineGame);
  const players = useAppSelector(getPlayers);

  const bottomPlayer = players[0];
  const topPlayer = players[1];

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
      {/* Undo and forfeit only change local state, so online games hide them. */}
      <GamePlayer player={bottomPlayer} isPlayable={!isOnline} />
    </GameScreen>
  );
};
