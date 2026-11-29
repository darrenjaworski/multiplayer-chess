import { Chess } from "chess.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRealStore } from "../../../test-config/realStore";
import {
  loadFromHistory,
  loadFromPGN,
  syncRemoteGame,
  undoMove,
} from "../game";
import { playMove } from "../gameSockets";

vi.mock("../../../providers/socket", () => ({ socket: { emit: vi.fn() } }));

// chess.js returns Move class instances; Redux state must hold plain objects.
describe("game state stays serializable", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => consoleError.mockRestore());

  const expectNoSerializabilityErrors = () =>
    expect(
      consoleError.mock.calls.filter(([message]: unknown[]) =>
        String(message).includes("non-serializable"),
      ),
    ).toEqual([]);

  const history = () => {
    const chess = new Chess();
    chess.move("e4");
    chess.move("d5");
    chess.move("exd5");
    // Payloads arrive from the server as JSON, i.e. already plain objects.
    return JSON.parse(JSON.stringify(chess.history({ verbose: true })));
  };

  it("after playing and undoing moves", () => {
    const store = createRealStore();
    store.dispatch(playMove({ from: "e2", to: "e4" }));
    store.dispatch(undoMove());
    expectNoSerializabilityErrors();
  });

  it("after loading history or PGN", () => {
    const store = createRealStore();
    store.dispatch(loadFromHistory(history()));
    store.dispatch(loadFromPGN("1. e4 e5"));
    expectNoSerializabilityErrors();
  });

  it("after applying server state", () => {
    const store = createRealStore();
    store.dispatch(
      syncRemoteGame({ history: history(), whitePlayer: "a", localColor: "w" }),
    );
    expectNoSerializabilityErrors();
  });
});
