import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useOpenGames } from "../useOpenGames";

const { socket, fetchOpenGames } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { EventEmitter } = require("events");
  return { socket: new EventEmitter(), fetchOpenGames: vi.fn() };
});
vi.mock("../../providers/socket", () => ({ socket }));
vi.mock("../../api/games", () => ({ fetchOpenGames }));

describe("useOpenGames", () => {
  beforeEach(() => {
    fetchOpenGames.mockReset();
    fetchOpenGames.mockResolvedValue([]);
  });

  it("is loading until the first response", () => {
    fetchOpenGames.mockReturnValue(new Promise(() => {}));
    const { result } = renderHook(() => useOpenGames());
    expect(result.current).toEqual({ games: null, error: false });
  });

  it("describes who is waiting and which color is open", async () => {
    fetchOpenGames.mockResolvedValue([
      { gameId: "g1", whitePlayer: "alice" },
      { gameId: "g2", blackPlayer: "bob" },
    ]);
    const { result } = renderHook(() => useOpenGames());

    await waitFor(() =>
      expect(result.current.games).toEqual([
        { gameId: "g1", playerName: "alice", openColor: "b" },
        { gameId: "g2", playerName: "bob", openColor: "w" },
      ]),
    );
  });

  it("refetches when the server says open games changed", async () => {
    const { result } = renderHook(() => useOpenGames());
    await waitFor(() => expect(result.current.games).toEqual([]));

    fetchOpenGames.mockResolvedValue([{ gameId: "g1", whitePlayer: "alice" }]);
    act(() => {
      socket.emit("openGamesChanged");
    });

    await waitFor(() => expect(result.current.games).toHaveLength(1));
  });

  it("refetches after reconnecting", async () => {
    renderHook(() => useOpenGames());
    await waitFor(() => expect(fetchOpenGames).toHaveBeenCalledTimes(1));

    act(() => {
      socket.emit("connect");
    });

    await waitFor(() => expect(fetchOpenGames).toHaveBeenCalledTimes(2));
  });

  it("reports an error when the server cannot be reached", async () => {
    fetchOpenGames.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useOpenGames());

    await waitFor(() => expect(result.current.error).toBe(true));
  });

  it("stops listening on unmount", () => {
    const { unmount } = renderHook(() => useOpenGames());
    unmount();
    expect(socket.listenerCount("openGamesChanged")).toBe(0);
    expect(socket.listenerCount("connect")).toBe(0);
  });
});
