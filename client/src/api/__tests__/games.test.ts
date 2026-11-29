import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createGame, fetchOpenGames } from "../games";

const respond = (body: unknown, ok = true) =>
  Promise.resolve({ ok, status: ok ? 200 : 500, json: async () => body });

describe("games api", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("fetches open games", async () => {
    fetchMock.mockReturnValue(
      respond([{ gameId: "g1", whitePlayer: "alice" }]),
    );

    expect(await fetchOpenGames()).toEqual([
      { gameId: "g1", whitePlayer: "alice" },
    ]);
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/games\?status=open$/);
  });

  it("creates a game with POST /games", async () => {
    fetchMock.mockReturnValue(respond({ gameId: "new" }));

    expect(await createGame()).toEqual({ gameId: "new" });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/games$/),
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("throws when the server responds with an error", async () => {
    fetchMock.mockReturnValue(respond({}, false));
    await expect(fetchOpenGames()).rejects.toThrow(/500/);
  });
});
