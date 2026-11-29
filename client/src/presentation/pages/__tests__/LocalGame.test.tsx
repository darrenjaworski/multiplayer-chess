import { ThemeProvider } from "@emotion/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import * as socketIoClient from "socket.io-client";
import { describe, expect, it, vi } from "vitest";
import {
  GameTypes,
  startOnlineGame,
} from "../../../state-management/slices/game";
import { createRealStore } from "../../../test-config/realStore";
import { theme } from "../../theme/theme";
import { LocalGame } from "../LocalGame";

const renderLocalGame = (store = createRealStore()) => {
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme.dark}>
        <MemoryRouter>
          <LocalGame />
        </MemoryRouter>
      </ThemeProvider>
    </Provider>,
  );
  return store;
};

const start = async (white = "Alice", black = "Bob") => {
  await userEvent.type(screen.getByLabelText(/white player name/i), white);
  await userEvent.type(screen.getByLabelText(/black player name/i), black);
  await userEvent.click(screen.getByRole("button", { name: /start game/i }));
};

describe("local game page", () => {
  it("starts with the setup form", () => {
    renderLocalGame();
    expect(screen.getByLabelText(/white player name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/black player name/i)).toBeInTheDocument();
    expect(screen.queryByTestId("game")).not.toBeInTheDocument();
  });

  it("shows the board with both names once started", async () => {
    renderLocalGame();
    await start();

    expect(screen.getByTestId("game")).toBeInTheDocument();
    const names = screen
      .getAllByTestId("player-name")
      .map((n) => n.textContent);
    expect(names).toEqual(expect.arrayContaining(["Alice", "Bob"]));
  });

  it("sets up a fresh local game, even after an online one", async () => {
    const store = createRealStore();
    store.dispatch(startOnlineGame("abc"));
    renderLocalGame(store);
    await start();

    const { game } = store.getState();
    expect(game.type).toBe(GameTypes.humanVsHumanLocal);
    expect(game.history).toEqual([]);
    expect(game.players.map((p) => p.username)).toEqual(["Alice", "Bob"]);
  });

  it("does not open a websocket connection", async () => {
    const ioSpy = vi.spyOn(socketIoClient, "io");
    renderLocalGame();
    await start();
    expect(ioSpy).not.toHaveBeenCalled();
  });
});
