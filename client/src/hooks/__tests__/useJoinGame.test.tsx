import { act, renderHook } from "@testing-library/react";
import { Provider } from "react-redux";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { startOnlineGame } from "../../state-management/slices/game";
import { createRealStore } from "../../test-config/realStore";
import { useJoinGame } from "../useJoinGame";

const { socket } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { EventEmitter } = require("events");
  const emitter = new EventEmitter();
  const outbound = vi.fn();
  return {
    socket: Object.assign(emitter, {
      outbound,
      // Outbound emits are recorded; inbound events are simulated with `receive`.
      receive: emitter.emit.bind(emitter),
      emit: outbound,
    }),
  };
});
vi.mock("../../providers/socket", () => ({ socket }));

const options = { gameId: "abc", playerName: "alice" } as const;

const renderJoin = (online: boolean) => {
  const store = createRealStore();
  if (online) store.dispatch(startOnlineGame("abc"));
  return renderHook(() => useJoinGame(options), {
    wrapper: ({ children }) => <Provider store={store}>{children}</Provider>,
  });
};

describe("useJoinGame", () => {
  beforeEach(() => {
    socket.outbound.mockClear();
    localStorage.clear();
  });

  it("does not join for local games", () => {
    renderJoin(false);
    expect(socket.outbound).not.toHaveBeenCalled();
  });

  it("joins the game for online games and leaves on unmount", () => {
    const { unmount } = renderJoin(true);
    expect(socket.outbound).toHaveBeenCalledWith("joinGame", options);

    unmount();
    expect(socket.outbound).toHaveBeenCalledWith("leaveGame", {
      gameId: "abc",
    });
  });

  it("presents this browser's seat token for the game", () => {
    localStorage.setItem("seatToken:abc", "secret");
    renderJoin(true);

    expect(socket.outbound).toHaveBeenCalledWith("joinGame", {
      ...options,
      seatToken: "secret",
    });
  });

  it("reports when the server does not know the game", () => {
    const { result } = renderJoin(true);
    expect(result.current.notFound).toBe(false);

    act(() => {
      socket.receive("gameNotFound", { gameId: "other" });
    });
    expect(result.current.notFound).toBe(false);

    act(() => {
      socket.receive("gameNotFound", { gameId: "abc" });
    });
    expect(result.current.notFound).toBe(true);
  });

  it("rejoins after the socket reconnects", () => {
    renderJoin(true);
    socket.outbound.mockClear();

    act(() => {
      socket.receive("connect");
    });

    expect(socket.outbound).toHaveBeenCalledWith("joinGame", options);
  });
});
