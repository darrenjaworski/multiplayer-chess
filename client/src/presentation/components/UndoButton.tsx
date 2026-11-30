import type { Color } from "chess.js";
import React, { useEffect, useState } from "react";
import { Button } from "../atoms/Button";

/** How long undo stays available after it becomes enabled. */
const UNDO_WINDOW_MS = 5000;

interface UndoButtonProps {
  handleClick: () => void;
  disabled: boolean;
  color: Color;
  children: React.ReactElement | string;
}

export const UndoButton = ({
  handleClick,
  disabled,
  color,
  children,
}: UndoButtonProps) => {
  const [expired, setExpired] = useState(false);

  // Each time undo becomes available again it gets a fresh window
  // (adjusting state during render rather than in an effect).
  const [wasDisabled, setWasDisabled] = useState(disabled);
  if (disabled !== wasDisabled) {
    setWasDisabled(disabled);
    setExpired(false);
  }

  useEffect(() => {
    if (disabled) return;
    const timeout = setTimeout(() => setExpired(true), UNDO_WINDOW_MS);
    return () => clearTimeout(timeout);
  }, [disabled]);

  return (
    <Button
      data-testid={`${color}-undo`}
      disabled={disabled || expired}
      onClick={handleClick}
      title="undo previous move"
    >
      {children}
    </Button>
  );
};
