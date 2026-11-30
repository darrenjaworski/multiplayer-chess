import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  syncRemoteGame,
  startOnlineGame,
  updatePlayerForfeit,
} from "../../../state-management/slices/game";
import { createRealStore, playSans } from "../../../test-config/realStore";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { CompletionModal } from "../CompletionModal";

vi.mock("../../../providers/socket", () => ({ socket: { emit: vi.fn() } }));

const renderModal = (store = createRealStore()) => {
  renderComponentWithStore(
    <CompletionModal isOpen handleClose={() => {}} />,
    store,
  );
  return store;
};

// The default local players are foo (white) and bar (black).
describe("CompletionModal", () => {
  it("names the winner of a checkmate", () => {
    const store = createRealStore();
    playSans(store, "f3", "e5", "g4", "Qh4#");
    renderModal(store);

    expect(screen.getByTestId("endgame-text")).toHaveTextContent(
      "bar wins by checkmate.",
    );
  });

  it("names who resigned and who won", () => {
    const store = createRealStore();
    store.dispatch(updatePlayerForfeit("b"));
    renderModal(store);

    expect(screen.getByTestId("endgame-text")).toHaveTextContent(
      "bar resigned. foo wins.",
    );
  });

  it("names players by colour on black's screen in an online game", () => {
    const store = createRealStore();
    store.dispatch(startOnlineGame("abc"));
    // Bob plays black, so he is drawn first (bottom of the board).
    store.dispatch(
      syncRemoteGame({
        history: [],
        whitePlayer: "alice",
        blackPlayer: "bob",
        localColor: "b",
        result: { winner: "w", reason: "checkmate" },
      }),
    );
    renderModal(store);

    expect(screen.getByTestId("endgame-text")).toHaveTextContent(
      "alice wins by checkmate.",
    );
  });

  it("reports a draw without a winner", () => {
    const store = createRealStore();
    store.dispatch(startOnlineGame("abc"));
    store.dispatch(
      syncRemoteGame({
        history: [],
        whitePlayer: "alice",
        blackPlayer: "bob",
        localColor: "w",
        result: { winner: null, reason: "stalemate" },
      }),
    );
    renderModal(store);

    expect(screen.getByTestId("endgame-text")).toHaveTextContent(
      "Draw by stalemate.",
    );
  });

  it("offers a way back to the lobby instead of a local reset online", () => {
    const store = createRealStore();
    store.dispatch(startOnlineGame("abc"));
    store.dispatch(
      syncRemoteGame({
        history: [],
        whitePlayer: "alice",
        blackPlayer: "bob",
        localColor: "w",
        result: { winner: "b", reason: "resignation" },
      }),
    );
    renderModal(store);

    expect(
      screen.getByRole("button", { name: /back to lobby/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /reset the game/i }),
    ).not.toBeInTheDocument();
  });

  it("keeps reset and new-game options for local games", () => {
    const store = createRealStore();
    store.dispatch(updatePlayerForfeit("w"));
    renderModal(store);

    expect(
      screen.getByRole("button", { name: /reset the game/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /set up a new game/i }),
    ).toBeInTheDocument();
  });

  it("resets a local game and closes the dialog", async () => {
    const store = createRealStore();
    playSans(store, "e4");
    store.dispatch(updatePlayerForfeit("w"));
    const handleClose = vi.fn();
    renderComponentWithStore(
      <CompletionModal isOpen handleClose={handleClose} />,
      store,
    );

    await userEvent.click(
      screen.getByRole("button", { name: /reset the game/i }),
    );

    expect(store.getState().game.history).toEqual([]);
    expect(store.getState().game.playerForfeit).toBeNull();
    expect(handleClose).toHaveBeenCalled();
  });

  it("goes back to the start page to set up a new game", async () => {
    window.history.pushState({}, "", "/local");
    const store = createRealStore();
    store.dispatch(updatePlayerForfeit("w"));
    renderModal(store);

    await userEvent.click(
      screen.getByRole("button", { name: /set up a new game/i }),
    );

    expect(window.location.pathname).toBe("/");
    expect(store.getState().game.playerForfeit).toBeNull();
  });
});
