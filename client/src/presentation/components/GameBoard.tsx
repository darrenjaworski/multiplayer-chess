import styled from "@emotion/styled";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  GameTypes,
  Player,
  PlayerType,
  WAITING_FOR_OPPONENT,
  getGameType,
  getIsEndgame,
  getIsOnlineGame,
  getPlayers,
  getTurn,
  updatePlayerForfeit,
} from "../../state-management/slices/game";
import { resignGame } from "../../state-management/slices/gameSockets";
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
  const dispatch = useAppDispatch();
  const gameType = useAppSelector(getGameType);
  const isOnline = useAppSelector(getIsOnlineGame);
  const isEndgame = useAppSelector(getIsEndgame);
  const turn = useAppSelector(getTurn);
  const players = useAppSelector(getPlayers);

  const bottomPlayer = players[0];
  const topPlayer = players[1];
  const opponentSeated = players.every(
    (player) => player.username !== WAITING_FOR_OPPONENT,
  );

  /** Which controls a player line shows, by game type. */
  const controlsFor = (player: Player) => {
    if (isOnline) {
      // Only this browser's player may resign, against a seated opponent.
      // Undo only changes local state, so online games don't offer it.
      return {
        canUndo: false,
        canResign:
          !isEndgame && opponentSeated && player.type === PlayerType.humanLocal,
        onResign: () => dispatch(resignGame()),
      };
    }
    return {
      canUndo: gameType === GameTypes.humanVsHumanLocal,
      canResign: !isEndgame && player.color === turn,
      onResign: () => dispatch(updatePlayerForfeit(player.color)),
    };
  };

  return (
    <GameScreen data-testid="game">
      <GameTicker />
      <GamePlayer player={topPlayer} {...controlsFor(topPlayer)} />
      <Chessboard
        boardOrientation={bottomPlayer.color === "b" ? "black" : "white"}
      />
      <GamePlayer player={bottomPlayer} {...controlsFor(bottomPlayer)} />
    </GameScreen>
  );
};
