import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Chess } from "chess.js";
import { describe, expect, it } from "vitest";
import { Player } from "../../../state-management/slices/game";
import {
  createStoreWithBlackTurn,
  createStoreWithGameState,
  createStoreWithHistory,
} from "../../../test-config/fakeStores";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { GamePlayer } from "../GamePlayer";

describe("GamePlayer", () => {
  it("shows icon when is players turn", () => {
    const player = {
      username: "darrenjaws",
      eloScore: 10,
      color: "b",
    } as Player;
    const blacksTurnStore = createStoreWithBlackTurn();

    renderComponentWithStore(<GamePlayer player={player} />, blacksTurnStore);
    const playerName = screen.getByTestId("player-turn-indicator");
    expect(playerName).toBeInTheDocument();
  });

  it("should not show icon when players turn is not active", () => {
    const player = {
      username: "darrenjaws",
      eloScore: 10,
      color: "b",
    } as Player;

    renderComponentWithStore(<GamePlayer player={player} />);
    const playerName = screen.queryByText("player-turn-indicator");
    expect(playerName).not.toBeInTheDocument();
  });

  it("undoes the last move when the player has just moved", async () => {
    const player = {
      username: "darrenjaws",
      eloScore: 10,
      color: "w",
    } as Player;
    // White just played Rxh2, so it is black's turn and white may undo.
    const store = createStoreWithHistory();
    const movesBefore = store.getState().game.history.length;

    renderComponentWithStore(<GamePlayer player={player} canUndo />, store);
    const undo = screen.getByTestId("w-undo");
    expect(undo).toBeEnabled();
    await userEvent.click(undo);

    expect(store.getState().game.history).toHaveLength(movesBefore - 1);
    expect(store.getState().game.turn).toBe("w");
  });

  it("disables undo on the player's own turn", () => {
    const player = {
      username: "darrenjaws",
      eloScore: 10,
      color: "b",
    } as Player;
    renderComponentWithStore(
      <GamePlayer player={player} canUndo />,
      createStoreWithBlackTurn(),
    );

    expect(screen.getByTestId("b-undo")).toBeDisabled();
  });

  it("hides undo when it isn't allowed", () => {
    const player = { username: "x", eloScore: 1, color: "w" } as Player;
    renderComponentWithStore(
      <GamePlayer player={player} />,
      createStoreWithHistory(),
    );
    expect(screen.queryByTestId("w-undo")).not.toBeInTheDocument();
  });

  it("displays check mate when in check mate", () => {
    const game = new Chess();
    game.loadPgn("1. g4 c6 2. f3 e5 3. c3 Qh4#");

    const store = createStoreWithGameState(game);

    const player = {
      username: "darrenjaws",
      eloScore: 10,
      color: "w",
    } as Player;

    renderComponentWithStore(<GamePlayer player={player} />, store);

    const checkMate = screen.getByTestId("player-check-mate");
    expect(checkMate).toBeInTheDocument();
  });

  it("displays check when in check", () => {
    const game = new Chess();
    game.loadPgn("1. g4 c6 2. f3 e5 3. e3 Qh4+");

    const store = createStoreWithGameState(game);

    const player = {
      username: "darrenjaws",
      eloScore: 10,
      color: "w",
    } as Player;

    renderComponentWithStore(<GamePlayer player={player} />, store);

    const checkMate = screen.getByTestId("player-check");
    expect(checkMate).toBeInTheDocument();
  });
});
