import { act, render } from "@testing-library/react";
import { Chess } from "chess.js";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import { startOnlineGame } from "../../state-management/slices/game";
import { createRealStore } from "../../test-config/realStore";
import { SocketIOProvider } from "../SocketIOProvider";

const { socket } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { EventEmitter } = require("events");
  return { socket: Object.assign(new EventEmitter(), { connected: false }) };
});
vi.mock("../socket", () => ({ socket }));

const setup = (online: boolean) => {
  const store = createRealStore();
  if (online) store.dispatch(startOnlineGame("abc"));
  const utils = render(
    <Provider store={store}>
      <SocketIOProvider>
        <h1>chess game</h1>
      </SocketIOProvider>
    </Provider>,
  );
  return { store, ...utils };
};

const serverState = () => {
  const chess = new Chess();
  chess.move("e4");
  return {
    gameId: "abc",
    fen: chess.fen(),
    history: chess.history({ verbose: true }),
    whitePlayer: "alice",
    blackPlayer: "bob",
  };
};

describe("SocketIOProvider", () => {
  it("ignores server events during local games", () => {
    const { store, unmount } = setup(false);
    act(() => {
      socket.emit("gameEvent", serverState());
    });
    expect(store.getState().game.history).toEqual([]);
    unmount();
  });

  it("applies server state for online games, seated by the assigned color", () => {
    const { store, unmount } = setup(true);
    act(() => {
      socket.emit("playerAssigned", { gameId: "abc", color: "b" });
      socket.emit("gameEvent", serverState());
    });

    const { game, gameSockets } = store.getState();
    expect(gameSockets.localColor).toBe("b");
    expect(game.history.map((m) => m.san)).toEqual(["e4"]);
    expect(game.players[0].username).toBe("bob");
    unmount();
  });

  it("remembers the seat token the server issues", () => {
    localStorage.clear();
    const { unmount } = setup(true);
    act(() => {
      socket.emit("playerAssigned", {
        gameId: "abc",
        color: "w",
        seatToken: "secret",
      });
    });

    expect(localStorage.getItem("seatToken:abc")).toBe("secret");
    unmount();
  });

  it("tracks the connection status", () => {
    const { store, unmount } = setup(true);
    act(() => {
      socket.emit("connect");
    });
    expect(store.getState().gameSockets.isConnected).toBe(true);
    act(() => {
      socket.emit("disconnect");
    });
    expect(store.getState().gameSockets.isConnected).toBe(false);
    unmount();
  });

  it("removes its listeners on unmount", () => {
    const { unmount } = setup(true);
    unmount();
    expect(socket.listenerCount("gameEvent")).toBe(0);
  });
});
