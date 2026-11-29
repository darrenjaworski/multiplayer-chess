import { ThemeProvider } from "@emotion/react";
import { act, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import {
  GameTypes,
  syncRemoteGame,
} from "../../../state-management/slices/game";
import { createRealStore } from "../../../test-config/realStore";
import { theme } from "../../theme/theme";
import { OnlineGame } from "../OnlineGame";

const { socket } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { EventEmitter } = require("events");
  const emitter = new EventEmitter();
  return { socket: Object.assign(emitter, { emit: vi.fn() }) };
});
vi.mock("../../../providers/socket", () => ({ socket }));

const renderAt = (path: string) => {
  const store = createRealStore();
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme.dark}>
        <MemoryRouter
          initialEntries={[{ pathname: path, state: { playerName: "alice" } }]}
        >
          <Routes>
            <Route path="/games/:id" element={<OnlineGame />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </Provider>,
  );
  return store;
};

describe("online game screen", () => {
  it("starts an online game for the id in the URL and joins it", () => {
    const store = renderAt("/games/abc");

    expect(store.getState().game.id).toBe("abc");
    expect(store.getState().game.type).toBe(GameTypes.humanVsHumanRemote);
    expect(socket.emit).toHaveBeenCalledWith(
      "joinGame",
      expect.objectContaining({ gameId: "abc", playerName: "alice" }),
    );
  });

  it("shows not found when the server does not know the game", () => {
    renderAt("/games/abc");
    act(() => {
      socket
        .listeners("gameNotFound")
        .forEach((listener: Function) => listener({ gameId: "abc" }));
    });

    expect(screen.queryByTestId("game")).not.toBeInTheDocument();
    expect(screen.getByText(/game not found/i)).toBeInTheDocument();
  });

  it("does not offer undo, which the server cannot apply", () => {
    const store = renderAt("/games/abc");
    act(() => {
      store.dispatch(
        syncRemoteGame({ history: [], whitePlayer: "alice", localColor: "w" }),
      );
    });

    expect(screen.queryByTestId("w-undo")).not.toBeInTheDocument();
  });
});
