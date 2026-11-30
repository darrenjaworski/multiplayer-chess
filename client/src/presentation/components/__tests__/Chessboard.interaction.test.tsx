import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  startOnlineGame,
  syncRemoteGame,
  updatePlayerForfeit,
} from "../../../state-management/slices/game";
import { playSounds } from "../../../state-management/slices/settings";
import { createRealStore, playSans } from "../../../test-config/realStore";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { movePieceSound, pieceCaptureSound } from "../../soundEffects";
import { Chessboard } from "../Chessboard";

// The seam: our Chessboard hands react-chessboard an `options` object of
// callbacks. Real dragging can't run in jsdom, so the stub captures the
// options and the tests call the callbacks the way the library would.
const { board, played } = vi.hoisted(() => ({
  board: { options: undefined as any },
  played: [] as string[],
}));
vi.mock("react-chessboard", async (importOriginal) => ({
  ...(await importOriginal<typeof import("react-chessboard")>()),
  Chessboard: ({ options }: { options: unknown }) => {
    board.options = options;
    return <div data-testid="board-stub" />;
  },
}));
vi.mock("use-sound", () => ({
  default: (src: string) => [() => played.push(src)],
}));
vi.mock("../../../providers/socket", () => ({ socket: { emit: vi.fn() } }));

const drop = (sourceSquare: string, targetSquare: string | null) => {
  let accepted = false;
  act(() => {
    accepted = board.options.onPieceDrop({
      piece: { pieceType: "", isSparePiece: false, position: sourceSquare },
      sourceSquare,
      targetSquare,
    });
  });
  return accepted;
};

/** A store with sound effects switched on (they default to off). */
const soundOnStore = () => {
  const store = createRealStore();
  store.dispatch(playSounds(true));
  return store;
};

const renderBoard = (store = createRealStore()) => {
  renderComponentWithStore(<Chessboard />, store);
  return store;
};

const sans = (store: ReturnType<typeof createRealStore>) =>
  store.getState().game.history.map((m) => m.san);

describe("Chessboard interactions", () => {
  beforeEach(() => {
    played.length = 0;
  });

  it("lays out coordinates in the corners of each square, in a readable size", () => {
    renderBoard();

    // Only colour is set per board; position and size must come from the
    // library defaults, or the labels collapse to zero width and vanish.
    expect(board.options.numericNotationStyle).toMatchObject({
      position: "absolute",
      fontSize: expect.any(String),
    });
    expect(board.options.alphaNotationStyle).toMatchObject({
      position: "absolute",
      fontSize: expect.any(String),
    });
  });

  it("plays a legal drop and its move sound", () => {
    const store = renderBoard(soundOnStore());

    expect(drop("e2", "e4")).toBe(true);

    expect(sans(store)).toEqual(["e4"]);
    expect(played).toEqual([movePieceSound]);
  });

  it("rejects an illegal drop without a sound", () => {
    const store = renderBoard(soundOnStore());

    expect(drop("e2", "e5")).toBe(false);

    expect(sans(store)).toEqual([]);
    expect(played).toEqual([]);
  });

  it("rejects a piece dropped off the board", () => {
    renderBoard();
    expect(drop("e2", null)).toBe(false);
  });

  it("plays the capture sound for a capture", () => {
    const store = soundOnStore();
    playSans(store, "e4", "d5");
    renderBoard(store);

    expect(drop("e4", "d5")).toBe(true);

    expect(sans(store).at(-1)).toBe("exd5");
    expect(played).toEqual([pieceCaptureSound]);
  });

  it("stays quiet by default, with sound effects off", () => {
    renderBoard();

    drop("e2", "e4");

    expect(played).toEqual([]);
  });

  it("does not let a player move on the opponent's turn", () => {
    const store = createRealStore();
    store.dispatch(startOnlineGame("abc"));
    // This browser plays black; white is to move.
    store.dispatch(
      syncRemoteGame({
        history: [],
        whitePlayer: "alice",
        blackPlayer: "bob",
        localColor: "b",
      }),
    );
    renderBoard(store);

    expect(board.options.allowDragging).toBe(false);
    expect(drop("e7", "e5")).toBe(false);
    expect(sans(store)).toEqual([]);
  });

  it("asks which piece to promote to, then promotes", async () => {
    const store = createRealStore();
    // White pawn reaches b7 with black's rook still on a8.
    playSans(store, "a4", "h6", "a5", "h5", "a6", "h4", "axb7", "h3");
    renderBoard(store);

    expect(drop("b7", "a8")).toBe(false); // held until a piece is chosen
    const dialog = screen.getByTestId("promotion-modal");
    await userEvent.click(dialog.querySelectorAll("svg")[0]); // queen

    expect(sans(store).at(-1)).toBe("bxa8=Q");
  });

  it("highlights a piece's legal moves on hover and clears them after", () => {
    renderBoard();

    act(() => board.options.onMouseOverSquare({ square: "g1", piece: null }));
    expect(Object.keys(board.options.squareStyles).sort()).toEqual([
      "f3",
      "g1",
      "h3",
    ]);

    act(() => board.options.onMouseOutSquare({ square: "g1", piece: null }));
    expect(board.options.squareStyles).toEqual({});
  });

  it("shows no hints for an empty square", () => {
    renderBoard();
    act(() => board.options.onMouseOverSquare({ square: "e4", piece: null }));
    expect(board.options.squareStyles).toEqual({});
  });

  it("opens the end-of-game dialog when the game ends", () => {
    const store = renderBoard();
    expect(screen.queryByText("The Game is over!")).not.toBeInTheDocument();

    act(() => {
      store.dispatch(updatePlayerForfeit("w"));
    });

    expect(screen.getByText("The Game is over!")).toBeInTheDocument();
  });
});
