import styled from "@emotion/styled";
import type { Color } from "chess.js";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  GameOutcome,
  Player,
  getGameOutcome,
  getIsOnlineGame,
  getPlayers,
  resetGame,
} from "../../state-management/slices/game";
import { Button } from "../atoms/Button";
import { GameHistory } from "./GameHistory";
import { Modal } from "./Modal";

interface CompletionModalProps {
  handleClose: () => void;
  isOpen: boolean;
}

const ConfirmationButtons = styled.div`
  display: flex;
  flex-direction: row;
  justify-content: flex-start;
  > button:last-child {
    margin-left: 0.5rem;
  }
`;

/** Describes how the game ended, naming players by colour (not by position). */
export function describeOutcome(outcome: GameOutcome, players: Player[]) {
  const nameOf = (color: Color) =>
    players.find((player) => player.color === color)?.username ??
    (color === "w" ? "White" : "Black");

  if (outcome.winner === null) {
    return outcome.reason === "stalemate"
      ? "Draw by stalemate."
      : "The game is a draw.";
  }

  const winner = nameOf(outcome.winner);
  const loser = nameOf(outcome.winner === "w" ? "b" : "w");
  switch (outcome.reason) {
    case "checkmate":
      return `${winner} wins by checkmate.`;
    case "resignation":
      return `${loser} resigned. ${winner} wins.`;
    case "timeout":
      return `${loser} ran out of time. ${winner} wins.`;
    default:
      return `${winner} wins.`;
  }
}

export const CompletionModal = ({
  isOpen,
  handleClose,
}: CompletionModalProps) => {
  const players = useAppSelector(getPlayers);
  const outcome = useAppSelector(getGameOutcome);
  const isOnline = useAppSelector(getIsOnlineGame);
  const navigate = useNavigate();
  const dispatch = useAppDispatch();

  const handleBackToStart = () => {
    dispatch(resetGame());
    navigate("/");
  };

  const handleGameReset = () => {
    dispatch(resetGame());
    handleClose();
  };

  return (
    <Modal isOpen={isOpen} handleClose={handleClose}>
      <>
        <h1>The Game is over!</h1>
        <h2 data-testid="endgame-text">
          {outcome && describeOutcome(outcome, players)}
        </h2>
        <ConfirmationButtons>
          {isOnline ? (
            // The server holds an online game's result, so it can't be reset here.
            <Button onClick={() => navigate("/games")}>Back to lobby</Button>
          ) : (
            <>
              <Button onClick={handleGameReset}>Reset the game</Button>
              <Button onClick={handleBackToStart}>Set up a new game</Button>
            </>
          )}
        </ConfirmationButtons>
        <GameHistory />
      </>
    </Modal>
  );
};
