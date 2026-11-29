import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  WAITING_FOR_OPPONENT,
  startOnlineGame,
  syncRemoteGame,
} from "../../../state-management/slices/game";
import { createRealStore } from "../../../test-config/realStore";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { GameBoard } from "../GameBoard";

const { emit } = vi.hoisted(() => ({ emit: vi.fn() }));
vi.mock("../../../providers/socket", () => ({ socket: { emit } }));

const onlineGame = (opts: { blackPlayer?: string; result?: any } = {}) => {
  const store = createRealStore();
  store.dispatch(startOnlineGame("abc"));
  store.dispatch(
    syncRemoteGame({
      history: [],
      whitePlayer: "alice",
      blackPlayer: "blackPlayer" in opts ? opts.blackPlayer : "bob",
      localColor: "w",
      result: opts.result,
    }),
  );
  return store;
};

const resignButtons = () =>
  screen.queryAllByRole("button", { name: /resign/i });

describe("resigning", () => {
  it("lets an online player resign after confirming", async () => {
    emit.mockClear();
    renderComponentWithStore(<GameBoard />, onlineGame());

    expect(resignButtons()).toHaveLength(1); // only for this player
    await userEvent.click(resignButtons()[0]);
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveTextContent("alice, are you sure you want to resign?");
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Resign" }),
    );

    expect(emit).toHaveBeenCalledWith("resign", { gameId: "abc" });
  });

  it("does not offer resigning before an opponent has joined", () => {
    renderComponentWithStore(
      <GameBoard />,
      onlineGame({ blackPlayer: undefined }),
    );
    expect(screen.getByText(WAITING_FOR_OPPONENT)).toBeInTheDocument();
    expect(resignButtons()).toHaveLength(0);
  });

  it("does not offer resigning once the game is over", () => {
    renderComponentWithStore(
      <GameBoard />,
      onlineGame({ result: { winner: "b", reason: "checkmate" } }),
    );
    expect(resignButtons()).toHaveLength(0);
  });

  it("lets the local player on the move resign a local game", async () => {
    const store = createRealStore();
    renderComponentWithStore(<GameBoard />, store);

    // White (foo) is to move, so only foo can resign.
    expect(resignButtons()).toHaveLength(1);
    await userEvent.click(resignButtons()[0]);
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Resign",
      }),
    );

    expect(store.getState().game.playerForfeit).toBe("w");
  });

  it("can be cancelled", async () => {
    const store = createRealStore();
    renderComponentWithStore(<GameBoard />, store);

    await userEvent.click(resignButtons()[0]);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(store.getState().game.playerForfeit).toBeNull();
  });
});
