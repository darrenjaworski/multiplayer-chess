import { ThemeProvider } from "@emotion/react";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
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

const renderAt = (
  path: string,
  state: { playerName?: string } | null = { playerName: "alice" },
) => {
  const store = createRealStore();
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme.dark}>
        <MemoryRouter
          initialEntries={[{ pathname: path, state }]}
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
  beforeEach(() => {
    socket.emit.mockClear();
    localStorage.clear();
  });

  it("asks for a name when a shared link is opened without one", async () => {
    renderAt("/games/abc", null);

    expect(screen.queryByTestId("game")).not.toBeInTheDocument();
    expect(socket.emit).not.toHaveBeenCalledWith(
      "joinGame",
      expect.anything(),
    );

    await userEvent.type(screen.getByLabelText(/your name/i), "Bob");
    await userEvent.click(screen.getByRole("button", { name: /join game/i }));

    expect(socket.emit).toHaveBeenCalledWith(
      "joinGame",
      expect.objectContaining({ gameId: "abc", playerName: "Bob" }),
    );
    expect(localStorage.getItem("playerName")).toBe("Bob");
    expect(screen.getByTestId("game")).toBeInTheDocument();
  });

  it("joins straight away with a remembered name", () => {
    localStorage.setItem("playerName", "Bob");
    renderAt("/games/abc", null);

    expect(screen.queryByLabelText(/your name/i)).not.toBeInTheDocument();
    expect(socket.emit).toHaveBeenCalledWith(
      "joinGame",
      expect.objectContaining({ gameId: "abc", playerName: "Bob" }),
    );
  });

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
