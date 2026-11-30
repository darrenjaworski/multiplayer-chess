import styled from "@emotion/styled";
import { useState } from "react";
import { BsFlagFill } from "react-icons/bs";
import { FaChessKnight } from "react-icons/fa";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  GameModes,
  GAME_MODES,
  getGameMode,
  getGameStarted,
  getIsColorInCheck,
  getIsColorInCheckMate,
  getIsEndgame,
  getTurn,
  Player,
  undoMove,
} from "../../state-management/slices/game";
import { Button } from "../atoms/Button";
import { Modal } from "./Modal";
import { PlayerCapturedPieces } from "./PlayerCapturedPieces";
import { PlayerCountdown } from "./PlayerCountdown";
import { UndoButton } from "./UndoButton";

interface GamePlayerProps {
  player: Player;
  /** Show the undo button (local untimed games). */
  canUndo?: boolean;
  /** Show the resign button; `onResign` runs after the player confirms. */
  canResign?: boolean;
  onResign?: () => void;
}

// Every row keeps the same height whatever it shows (a blank or long name,
// turn and resign icons, check, captured pieces), so the board never moves.
const PlayerContainer = styled.div`
  color: steelblue;
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
  height: 3.25rem;
  flex-shrink: 0;
  overflow: hidden;
`;

const PlayerName = styled.div`
  min-width: 0;
  > h2 {
    margin: 0;
    /* One fixed line, even when the name is blank or the icons change. */
    height: 1.75rem;
    line-height: 1.75rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
`;

const TurnIcon = styled(FaChessKnight)`
  margin-left: 0.5rem;
  font-size: 1rem;
`;

const ResignButton = styled.button`
  margin-left: 0.5rem;
  padding: 0.125rem;
  border: none;
  background: none;
  cursor: pointer;
  /* A white flag of surrender. The thin dark outline keeps it visible on
     the light theme's near-white background. */
  color: #ffffff;
  filter: drop-shadow(0 0 1px #000) drop-shadow(0 0 0.5px #000);
  vertical-align: middle;
  line-height: 0;
  &:hover,
  &:focus-visible {
    filter: drop-shadow(0 0 1px #000) drop-shadow(0 0 0.5px #000)
      drop-shadow(0 0 3px rgba(255, 255, 255, 0.6));
  }
`;

const ConfirmationButtons = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: flex-end;
  > button:last-child {
    margin-left: 0.5rem;
  }
`;

export const GamePlayer = (props: GamePlayerProps) => {
  const { player, canUndo = false, canResign = false, onResign } = props;
  const { username, color: piecesColor } = player;

  const [confirmResign, setConfirmResign] = useState(false);

  const dispatch = useAppDispatch();
  const gameTurn = useAppSelector(getTurn);
  const isPlayerInCheck = useAppSelector(getIsColorInCheck(piecesColor));
  const isPlayerCheckMated = useAppSelector(getIsColorInCheckMate(piecesColor));
  const gameHasStarted = useAppSelector(getGameStarted);
  const mode = useAppSelector(getGameMode);
  const isEndgame = useAppSelector(getIsEndgame);

  const isPlayersTurn = gameTurn === piecesColor;
  // Seconds per player in timed modes; undefined when untimed.
  const timeLimit = GAME_MODES[mode].time;
  const shouldDisable = isPlayersTurn || !gameHasStarted;

  const handleUndoClick = () => dispatch(undoMove());

  const handleConfirmedResign = () => {
    setConfirmResign(false);
    onResign?.();
  };

  return (
    <PlayerContainer data-testid="player">
      <Modal isOpen={confirmResign} handleClose={() => setConfirmResign(false)}>
        <>
          <h2>{username}, are you sure you want to resign?</h2>
          <ConfirmationButtons>
            <Button onClick={() => setConfirmResign(false)}>Cancel</Button>
            <Button onClick={handleConfirmedResign}>Resign</Button>
          </ConfirmationButtons>
        </>
      </Modal>
      <PlayerName>
        <h2 data-testid="player-name">
          {username}
          {canResign && (
            <ResignButton
              type="button"
              aria-label={`Resign as ${username}`}
              title="Resign"
              onClick={() => setConfirmResign(true)}
            >
              <BsFlagFill size="1rem" aria-hidden />
            </ResignButton>
          )}
          {isPlayerInCheck && !isPlayerCheckMated && (
            <span data-testid="player-check"> - check</span>
          )}
          {isPlayerCheckMated && (
            <span data-testid="player-check-mate"> - check mate</span>
          )}
          {isPlayersTurn && <TurnIcon data-testid={"player-turn-indicator"} />}
        </h2>
      </PlayerName>
      <PlayerCapturedPieces piecesColor={piecesColor} />
      {mode === GameModes.untimed && canUndo && (
        <UndoButton
          handleClick={handleUndoClick}
          disabled={shouldDisable}
          color={piecesColor}
        >
          undo last move
        </UndoButton>
      )}
      {timeLimit !== undefined && (
        <PlayerCountdown
          color={piecesColor}
          turn={isPlayersTurn && gameHasStarted && !isEndgame}
          startTime={timeLimit}
        />
      )}
    </PlayerContainer>
  );
};
