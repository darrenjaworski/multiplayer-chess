import { Chess } from "chess.js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createRealStore } from "../../../test-config/realStore";
import { PlayerType, startOnlineGame, updatePlayerForfeit } from "../game";
import {
  assignedColor,
  playMove,
  receiveGameState,
  resignGame,
  sendMove,
} from "../gameSockets";

const { emit } = vi.hoisted(() => ({ emit: vi.fn() }));
vi.mock("../../../providers/socket", () => ({ socket: { emit } }));

describe("gameSockets slice", () => {
  beforeEach(() => emit.mockClear());

  describe("sendMove", () => {
    it("sends the move to the server for online games", () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));

      store.dispatch(sendMove({ from: "e2", to: "e4" }));

      expect(emit).toHaveBeenCalledWith("makeMove", {
        gameId: "abc",
        move: { from: "e2", to: "e4" },
      });
    });

    it("does nothing for local games", () => {
      const store = createRealStore();
      store.dispatch(sendMove({ from: "e2", to: "e4" }));
      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe("playMove", () => {
    it("applies a legal move locally and returns it", () => {
      const store = createRealStore();
      const move = store.dispatch(playMove({ from: "e2", to: "e4" }));

      expect(move?.san).toBe("e4");
      expect(store.getState().game.history.map((m) => m.san)).toEqual(["e4"]);
      expect(store.getState().game.turn).toBe("b");
    });

    it("returns null for an illegal move instead of throwing", () => {
      const store = createRealStore();
      const move = store.dispatch(playMove({ from: "e2", to: "e5" }));

      expect(move).toBeNull();
      expect(store.getState().game.history).toEqual([]);
    });

    it("records captured pieces", async () => {
      const store = createRealStore();
      for (const [from, to] of [
        ["e2", "e4"],
        ["d7", "d5"],
        ["e4", "d5"],
      ]) {
        store.dispatch(playMove({ from, to }));
      }

      expect(store.getState().game.captured).toEqual([
        { color: "b", type: "p" },
      ]);
    });

    it("sends the move to the server in online games", async () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));
      store.dispatch(playMove({ from: "e2", to: "e4" }));

      expect(emit).toHaveBeenCalledWith("makeMove", {
        gameId: "abc",
        move: { from: "e2", to: "e4" },
      });
    });

    it("refuses moves once the game is over", () => {
      const store = createRealStore();
      store.dispatch(updatePlayerForfeit("w"));

      const move = store.dispatch(playMove({ from: "e2", to: "e4" }));

      expect(move).toBeNull();
      expect(store.getState().game.history).toEqual([]);
    });

    it("does not send illegal moves", async () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));
      store.dispatch(playMove({ from: "e2", to: "e5" }));

      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe("resignGame", () => {
    it("tells the server this player resigns", () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));

      store.dispatch(resignGame());

      expect(emit).toHaveBeenCalledWith("resign", { gameId: "abc" });
    });

    it("does nothing for local games", () => {
      const store = createRealStore();
      store.dispatch(resignGame());
      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe("receiveGameState with a result", () => {
    it("stores the result the server sends", () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));
      store.dispatch(
        receiveGameState({
          gameId: "abc",
          fen: "",
          history: [],
          whitePlayer: "alice",
          blackPlayer: "bob",
          result: { winner: "b", reason: "checkmate" },
        }),
      );

      expect(store.getState().game.result).toEqual({
        winner: "b",
        reason: "checkmate",
      });
    });
  });

  describe("receiveGameState", () => {
    it("applies server state using the color this client was assigned", () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));
      store.dispatch(assignedColor("b"));

      const chess = new Chess();
      chess.move("e4");
      store.dispatch(
        receiveGameState({
          gameId: "abc",
          fen: chess.fen(),
          history: chess.history({ verbose: true }),
          whitePlayer: "alice",
          blackPlayer: "bob",
        }),
      );

      const { game } = store.getState();
      expect(game.history).toHaveLength(1);
      expect(game.players[0]).toMatchObject({
        username: "bob",
        type: PlayerType.humanLocal,
      });
    });

    it("ignores state for a different game", () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));
      store.dispatch(
        receiveGameState({
          gameId: "other",
          fen: "",
          history: new Chess("8/8/8/8/8/8/8/K6k w - - 0 1").history({
            verbose: true,
          }),
          whitePlayer: "x",
        }),
      );

      expect(store.getState().game.players[0].username).not.toBe("x");
    });
  });
});
