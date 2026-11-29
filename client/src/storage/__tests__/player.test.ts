import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getPlayerName,
  getSeatToken,
  setPlayerName,
  setSeatToken,
} from "../player";

describe("player storage", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("remembers the player's name", () => {
    expect(getPlayerName()).toBe("");
    setPlayerName("Alice");
    expect(getPlayerName()).toBe("Alice");
  });

  it("keeps a separate seat token per game", () => {
    setSeatToken("game-1", "token-1");
    setSeatToken("game-2", "token-2");

    expect(getSeatToken("game-1")).toBe("token-1");
    expect(getSeatToken("game-2")).toBe("token-2");
    expect(getSeatToken("game-3")).toBeUndefined();
  });

  it("keeps working when storage is unavailable", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(() => setPlayerName("Alice")).not.toThrow();
    expect(getPlayerName()).toBe("");
    expect(() => setSeatToken("game-1", "t")).not.toThrow();
    expect(getSeatToken("game-1")).toBeUndefined();
  });
});
