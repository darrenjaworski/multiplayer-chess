import { useTheme } from "@emotion/react";
import styled from "@emotion/styled";
import { Color } from "chess.js";
import { useEffect, useState } from "react";
import { FaClock, FaUserClock } from "react-icons/fa";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  getGameStarted,
  getTurn,
  updatePlayerClock,
  updatePlayerTimeout,
} from "../../state-management/slices/game";

interface PlayerCountdownProps {
  startTime: number;
  turn: boolean;
  color: Color;
}

interface CenteredClockProps {
  turn: boolean;
}

const CenteredClock = styled.div<CenteredClockProps>`
  display: flex;
  flex-direction: row;
  justify-content: centered;
  gap: 0.25rem;
  color: ${(props) => (props.turn ? "red" : "steelblue")};
`;

export function getMinSec(remaining: number): string {
  if (remaining < 0) return "";
  const remainingMin = Math.floor(remaining / 60);
  const remainingSec = remaining % 60;
  const displayMin = remainingMin > 0 ? `${remainingMin}:` : "";
  const displaySec =
    remainingSec.toString().length === 1 ? `0${remainingSec}` : remainingSec;
  return `${displayMin}${displaySec}`;
}

export const PlayerCountdown = (props: PlayerCountdownProps) => {
  const { startTime, turn, color } = props;

  const theme = useTheme();
  const gameTurn = useAppSelector(getTurn);
  const gameStarted = useAppSelector(getGameStarted);

  const dispatch = useAppDispatch();
  const [timeLeft, setTimeLeft] = useState(startTime);

  // One interval per turn; the functional update avoids a stale timeLeft.
  useEffect(() => {
    if (!turn) return;
    const playerClock = setInterval(
      () => setTimeLeft((left) => Math.max(left - 1, 0)),
      1000,
    );
    return () => clearInterval(playerClock);
  }, [turn]);

  // Running out of time ends the game, once.
  useEffect(() => {
    if (turn && timeLeft === 0) dispatch(updatePlayerTimeout(true));
  }, [turn, timeLeft, dispatch]);

  useEffect(() => {
    if (!gameStarted) return;
    if (gameTurn === color) return;
    dispatch(updatePlayerClock(timeLeft));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameTurn]);

  return (
    <CenteredClock turn={turn} data-testid={`player-${color}-countdown`}>
      {turn ? (
        <FaUserClock color={theme.colors.secondary} />
      ) : (
        <FaClock color={theme.colors.text} />
      )}
      <span data-testid={`player-${color}-countdown-remaining`}>
        {getMinSec(timeLeft)}
      </span>
    </CenteredClock>
  );
};
