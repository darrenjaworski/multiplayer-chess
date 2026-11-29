import styled from "@emotion/styled";
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useJoinGame } from "../../hooks/useJoinGame";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  getGameId,
  getIsOnlineGame,
  startOnlineGame,
} from "../../state-management/slices/game";
import { getPlayerName, setPlayerName } from "../../storage/player";
import { Button } from "../atoms/Button";
import { GameBoard } from "../components/GameBoard";

/** Matches the server's limit in server/src/games/validation.ts. */
const MAX_NAME_LENGTH = 30;

interface OnlineGameState {
  playerName?: string;
  preferredColor?: "white" | "black";
}

const NameForm = styled.form`
  max-width: 360px;
  margin: 4rem auto;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

/**
 * /games/:id. Players arriving from the lobby bring their name; anyone opening
 * a shared link uses the name this browser remembers, or is asked for one
 * before joining.
 */
export const OnlineGame = () => {
  const { id = "" } = useParams();
  const state = (useLocation().state as OnlineGameState | null) ?? {};
  const [playerName, setName] = useState(
    () => state.playerName || getPlayerName(),
  );
  const [draft, setDraft] = useState("");

  if (!playerName) {
    const handleSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const name = draft.trim();
      if (!name) return;
      setPlayerName(name);
      setName(name);
    };

    return (
      <NameForm onSubmit={handleSubmit}>
        <h2>Join this game</h2>
        <label htmlFor="online-game-player-name">Your name</label>
        <input
          id="online-game-player-name"
          value={draft}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Enter your name to play"
          autoFocus
        />
        <Button type="submit" variant="contained" disabled={!draft.trim()}>
          Join game
        </Button>
      </NameForm>
    );
  }

  return (
    <OnlineGameSession
      id={id}
      playerName={playerName}
      preferredColor={state.preferredColor}
    />
  );
};

interface OnlineGameSessionProps {
  id: string;
  playerName: string;
  preferredColor?: "white" | "black";
}

/** Joins the game once a name is known, and shows its board. */
const OnlineGameSession = ({
  id,
  playerName,
  preferredColor,
}: OnlineGameSessionProps) => {
  const dispatch = useAppDispatch();
  const gameId = useAppSelector(getGameId);
  const isOnline = useAppSelector(getIsOnlineGame);

  useEffect(() => {
    if (id !== gameId || !isOnline) dispatch(startOnlineGame(id));
  }, [id, gameId, isOnline, dispatch]);

  const { notFound } = useJoinGame({ gameId: id, playerName, preferredColor });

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
