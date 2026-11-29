import { useState } from "react";
import { GameBoard } from "../components/GameBoard";
import { LocalGameSetup } from "./LocalGameSetup";

/** /local: name both players, then play on one screen. */
export const LocalGame = () => {
  const [started, setStarted] = useState(false);
  return started ? (
    <GameBoard />
  ) : (
    <LocalGameSetup onStart={() => setStarted(true)} />
  );
};
