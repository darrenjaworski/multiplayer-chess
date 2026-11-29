import { Chess, Move } from "chess.js";
import { describe, expect, it } from "vitest";
import { createRealStore } from "../../../test-config/realStore";
import {
  GameTypes,
  PlayerType,
  getGameOutcome,
  getIsEndgame,
  loadFromHistory,
  startOnlineGame,
  syncRemoteGame,
  updateGame,
  updateGameType,
  updatePlayerForfeit,
  updatePlayerTimeout,
} from "../game";

const historyOf = (...sans: string[]): Move[] => {
  const chess = new Chess();
  sans.forEach((san) => chess.move(san));
  return chess.history({ verbose: true });
};

describe("game slice", () => {
  it("has no game id until an online game starts", () => {
    const store = createRealStore();
    expect(store.getState().game.id).toBe("");
  });

  describe("getIsEndgame", () => {
    it("is false while the game is in progress", () => {
      const store = createRealStore();
      expect(getIsEndgame(store.getState())).toBe(false);
    });

    it("is true after a player forfeits", () => {
      const store = createRealStore();
      store.dispatch(updatePlayerForfeit("w"));
      expect(getIsEndgame(store.getState())).toBe(true);
    });

    it("is true after a player runs out of time", () => {
      const store = createRealStore();
      store.dispatch(updatePlayerTimeout(true));
      expect(getIsEndgame(store.getState())).toBe(true);
    });

    it("is true after checkmate", () => {
      const store = createRealStore();
      store.dispatch(loadFromHistory(historyOf("f3", "e5", "g4", "Qh4#")));
      expect(getIsEndgame(store.getState())).toBe(true);
    });
  });

  describe("getGameOutcome", () => {
    it("is null while the game is in progress", () => {
      const store = createRealStore();
      expect(getGameOutcome(store.getState())).toBeNull();
    });

    it("names the mating side as the winner of a checkmate", () => {
      const store = createRealStore();
      store.dispatch(loadFromHistory(historyOf("f3", "e5", "g4", "Qh4#")));
      expect(getGameOutcome(store.getState())).toEqual({
        winner: "b",
        reason: "checkmate",
      });
    });

    it("treats a local forfeit as a resignation by that colour", () => {
      const store = createRealStore();
      store.dispatch(updatePlayerForfeit("b"));
      expect(getGameOutcome(store.getState())).toEqual({
        winner: "w",
        reason: "resignation",
      });
    });

    it("gives a timeout to the player who was not on the clock", () => {
      const store = createRealStore();
      store.dispatch(updatePlayerTimeout(true)); // white to move ran out
      expect(getGameOutcome(store.getState())).toEqual({
        winner: "b",
        reason: "timeout",
      });
    });

    it("uses the server's result for online games", () => {
      const store = createRealStore();
      store.dispatch(
        syncRemoteGame({
          history: [],
          whitePlayer: "alice",
          blackPlayer: "bob",
          localColor: "b",
          result: { winner: "w", reason: "resignation" },
        }),
      );

      expect(getIsEndgame(store.getState())).toBe(true);
      expect(getGameOutcome(store.getState())).toEqual({
        winner: "w",
        reason: "resignation",
      });
    });

    it("clears the server's result when a new online game starts", () => {
      const store = createRealStore();
      store.dispatch(
        syncRemoteGame({
          history: [],
          localColor: "w",
          result: { winner: null, reason: "stalemate" },
        }),
      );
      store.dispatch(startOnlineGame("next"));
      expect(getGameOutcome(store.getState())).toBeNull();
    });
  });

  it("sets the game type", () => {
    const store = createRealStore();
    store.dispatch(updateGameType(GameTypes.humanVsHumanRemote));
    expect(store.getState().game.type).toBe(GameTypes.humanVsHumanRemote);
  });

  describe("startOnlineGame", () => {
    it("resets to a fresh remote game with the given id", () => {
      const store = createRealStore();
      const [e4] = historyOf("e4");
      store.dispatch(updateGame({ fen: new Chess().fen(), move: e4 }));

      store.dispatch(startOnlineGame("abc"));

      const { game } = store.getState();
      expect(game.id).toBe("abc");
      expect(game.type).toBe(GameTypes.humanVsHumanRemote);
      expect(game.history).toEqual([]);
    });

    it("does not let anyone move until the server assigns seats", () => {
      const store = createRealStore();
      store.dispatch(startOnlineGame("abc"));

      const types = store.getState().game.players.map((p) => p.type);
      expect(types).toEqual([PlayerType.humanRemote, PlayerType.humanRemote]);
    });
  });

  describe("loadFromHistory", () => {
    it("derives captured pieces from the history", () => {
      const store = createRealStore();
      store.dispatch(loadFromHistory(historyOf("e4", "d5", "exd5")));

      expect(store.getState().game.captured).toEqual([
        { color: "b", type: "p" },
      ]);
    });
  });

  describe("syncRemoteGame", () => {
    const payload = {
      history: historyOf("e4", "d5", "exd5"),
      whitePlayer: "alice",
      blackPlayer: "bob",
    };

    it("puts the local player at the bottom and the opponent as remote", () => {
      const store = createRealStore();
      store.dispatch(syncRemoteGame({ ...payload, localColor: "b" }));

      const [bottom, top] = store.getState().game.players;
      expect(bottom).toMatchObject({
        username: "bob",
        color: "b",
        type: PlayerType.humanLocal,
      });
      expect(top).toMatchObject({
        username: "alice",
        color: "w",
        type: PlayerType.humanRemote,
      });
    });

    it("applies the position and captured pieces", () => {
      const store = createRealStore();
      store.dispatch(syncRemoteGame({ ...payload, localColor: "w" }));

      const { game } = store.getState();
      expect(game.history.map((m) => m.san)).toEqual(["e4", "d5", "exd5"]);
      expect(game.turn).toBe("b");
      expect(game.captured).toEqual([{ color: "b", type: "p" }]);
    });

    it("shows white at the bottom and nobody as local for spectators", () => {
      const store = createRealStore();
      store.dispatch(syncRemoteGame({ ...payload, localColor: null }));

      const [bottom, top] = store.getState().game.players;
      expect(bottom.color).toBe("w");
      expect([bottom.type, top.type]).toEqual([
        PlayerType.humanRemote,
        PlayerType.humanRemote,
      ]);
    });

    it("shows a placeholder name for an empty seat", () => {
      const store = createRealStore();
      store.dispatch(
        syncRemoteGame({ history: [], whitePlayer: "alice", localColor: "w" }),
      );

      expect(store.getState().game.players[1].username).toBe(
        "waiting for opponent…",
      );
    });
  });
});
