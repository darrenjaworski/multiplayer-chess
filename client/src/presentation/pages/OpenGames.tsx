import styled from "@emotion/styled";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MAX_NAME_LENGTH } from "../../api/contract";
import { createGame } from "../../api/games";
import { OpenGame, useOpenGames } from "../../hooks/useOpenGames";
import {
  getPlayerName,
  setPlayerName as rememberPlayerName,
} from "../../storage/player";
import { Button } from "../atoms/Button";

type ColorChoice = "white" | "black" | "auto";

const Page = styled.div`
  max-width: 480px;
  margin: 2rem auto;
  padding: 0 1rem;
  display: flex;
  flex-direction: column;
  gap: 2rem;
`;

const Section = styled.section`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const Field = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
`;

const Inline = styled.form`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.75rem;
`;

const ColorOptions = styled.fieldset`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
  border: none;
  margin: 0;
  padding: 0;
`;

const GameList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
`;

const GameRow = styled.li`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 0.75rem 1rem;
  border: 1px solid ${(props) => props.theme.colors.text};
  border-radius: 4px;
`;

const Waiting = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.125rem;
  min-width: 0;
  overflow-wrap: anywhere;
`;

const Detail = styled.span`
  font-size: 0.875rem;
  opacity: 0.75;
`;

const colorName = (color: OpenGame["openColor"]) =>
  color === "w" ? "white" : "black";

/** /games: create a game, join a waiting player, or join by id. */
export const OpenGames = () => {
  const { games, error } = useOpenGames();
  const navigate = useNavigate();
  const [playerName, setPlayerName] = useState(getPlayerName);
  const [color, setColor] = useState<ColorChoice>("auto");
  const [joinId, setJoinId] = useState("");
  const [creating, setCreating] = useState(false);
  const [createFailed, setCreateFailed] = useState(false);

  const name = playerName.trim();
  const hasName = name.length > 0;

  const openGame = (gameId: string, preferredColor?: "white" | "black") => {
    rememberPlayerName(name);
    navigate(`/games/${gameId}`, {
      state: { playerName: name, preferredColor },
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setCreateFailed(false);
    try {
      const { gameId } = await createGame();
      openGame(gameId, color === "auto" ? undefined : color);
    } catch {
      setCreateFailed(true);
      setCreating(false);
    }
  };

  const handleJoinById = (e: React.FormEvent) => {
    e.preventDefault();
    const id = joinId.trim();
    if (id) openGame(id);
  };

  return (
    <Page data-testid="open-games">
      <h2>Open games</h2>

      <Field>
        <label htmlFor="open-games-player-name">Your name</label>
        <input
          id="open-games-player-name"
          value={playerName}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => setPlayerName(e.target.value)}
          placeholder="Enter your name to play"
        />
      </Field>

      <Section aria-labelledby="waiting-heading">
        <h3 id="waiting-heading">Players waiting</h3>
        {error && <p>Couldn't reach the server. Retrying when it's back.</p>}
        {!error && games === null && <p>Looking for games…</p>}
        {games?.length === 0 && <p>Nobody is waiting right now.</p>}
        {games && games.length > 0 && (
          <GameList>
            {games.map((game) => (
              <GameRow key={game.gameId}>
                <Waiting>
                  <span>{game.playerName} is waiting</span>
                  <Detail>you'd play {colorName(game.openColor)}</Detail>
                </Waiting>
                <Button
                  variant="contained"
                  disabled={!hasName}
                  aria-label={`Join ${game.playerName}`}
                  onClick={() =>
                    openGame(game.gameId, colorName(game.openColor))
                  }
                >
                  Join
                </Button>
              </GameRow>
            ))}
          </GameList>
        )}
      </Section>

      <Section aria-labelledby="create-heading">
        <h3 id="create-heading">Start a new game</h3>
        <Inline onSubmit={handleCreate}>
          <ColorOptions>
            <legend>Play as</legend>
            {(["white", "black", "auto"] as ColorChoice[]).map((option) => (
              <label key={option}>
                <input
                  type="radio"
                  name="color"
                  value={option}
                  checked={color === option}
                  onChange={() => setColor(option)}
                />
                {option === "auto"
                  ? "Either"
                  : option[0].toUpperCase() + option.slice(1)}
              </label>
            ))}
          </ColorOptions>
          <Button
            type="submit"
            variant="contained"
            disabled={!hasName || creating}
          >
            Create game
          </Button>
        </Inline>
        {createFailed && <p>Couldn't create a game. Is the server running?</p>}
      </Section>

      <Section aria-labelledby="join-heading">
        <h3 id="join-heading">Have a game id?</h3>
        <Inline onSubmit={handleJoinById}>
          <Field>
            <label htmlFor="join-game-id">Game id</label>
            <input
              id="join-game-id"
              value={joinId}
              onChange={(e) => setJoinId(e.target.value)}
              placeholder="Paste a game id"
            />
          </Field>
          <Button
            type="submit"
            disabled={!hasName || !joinId.trim()}
            aria-label="Join by id"
          >
            Join
          </Button>
        </Inline>
      </Section>
    </Page>
  );
};
