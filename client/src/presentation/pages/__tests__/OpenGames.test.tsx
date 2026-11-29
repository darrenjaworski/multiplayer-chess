import { ThemeProvider } from "@emotion/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { OpenGame } from "../../../hooks/useOpenGames";
import { theme } from "../../theme/theme";
import { OpenGames } from "../OpenGames";

const { openGames, createGame } = vi.hoisted(() => ({
  openGames: {
    current: { games: null, error: false } as {
      games: OpenGame[] | null;
      error: boolean;
    },
  },
  createGame: vi.fn(),
}));
vi.mock("../../../hooks/useOpenGames", () => ({
  useOpenGames: () => openGames.current,
}));
vi.mock("../../../api/games", () => ({ createGame }));

const GameRoute = () => {
  const location = useLocation();
  return (
    <div data-testid="game-route">
      {location.pathname} {JSON.stringify(location.state)}
    </div>
  );
};

const renderPage = () =>
  render(
    <ThemeProvider theme={theme.dark}>
      <MemoryRouter initialEntries={["/games"]}>
        <Routes>
          <Route path="/games" element={<OpenGames />} />
          <Route path="/games/:id" element={<GameRoute />} />
        </Routes>
      </MemoryRouter>
    </ThemeProvider>,
  );

const setGames = (games: OpenGame[] | null, error = false) => {
  openGames.current = { games, error };
};

const typeName = (name: string) =>
  userEvent.type(screen.getByLabelText(/your name/i), name);

describe("open games page", () => {
  beforeEach(() => {
    setGames(null);
    createGame.mockReset();
    localStorage.clear();
  });

  it("fills in the remembered name", () => {
    localStorage.setItem("playerName", "Carol");
    renderPage();
    expect(screen.getByLabelText(/your name/i)).toHaveValue("Carol");
  });

  it("remembers the name used to join a game", async () => {
    setGames([{ gameId: "g1", playerName: "alice", openColor: "b" }]);
    renderPage();

    await typeName("Carol");
    await userEvent.click(screen.getByRole("button", { name: /join alice/i }));

    expect(localStorage.getItem("playerName")).toBe("Carol");
  });

  it("shows a loading message until the list arrives", () => {
    renderPage();
    expect(screen.getByText(/looking for games/i)).toBeInTheDocument();
  });

  it("says when the server cannot be reached", () => {
    setGames(null, true);
    renderPage();
    expect(screen.getByText(/couldn't reach the server/i)).toBeInTheDocument();
  });

  it("says when nobody is waiting", () => {
    setGames([]);
    renderPage();
    expect(screen.getByText(/nobody is waiting/i)).toBeInTheDocument();
  });

  it("lists each waiting player and the color you would play", () => {
    setGames([
      { gameId: "g1", playerName: "alice", openColor: "b" },
      { gameId: "g2", playerName: "bob", openColor: "w" },
    ]);
    renderPage();

    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent(/alice/);
    expect(items[0]).toHaveTextContent(/you'd play black/i);
    expect(items[1]).toHaveTextContent(/you'd play white/i);
  });

  it("requires a name before creating or joining", async () => {
    setGames([{ gameId: "g1", playerName: "alice", openColor: "b" }]);
    renderPage();

    const join = screen.getByRole("button", { name: /join alice/i });
    const create = screen.getByRole("button", { name: /create game/i });
    expect(join).toBeDisabled();
    expect(create).toBeDisabled();

    await typeName("carol");
    expect(join).toBeEnabled();
    expect(create).toBeEnabled();
  });

  it("joins a listed game in the open color", async () => {
    setGames([{ gameId: "g1", playerName: "alice", openColor: "b" }]);
    renderPage();

    await typeName("carol");
    await userEvent.click(screen.getByRole("button", { name: /join alice/i }));

    const route = screen.getByTestId("game-route");
    expect(route).toHaveTextContent("/games/g1");
    expect(route).toHaveTextContent('"playerName":"carol"');
    expect(route).toHaveTextContent('"preferredColor":"black"');
  });

  it("creates a game on the server and opens it with the chosen color", async () => {
    setGames([]);
    createGame.mockResolvedValue({ gameId: "new-id" });
    renderPage();

    await typeName("carol");
    await userEvent.click(screen.getByLabelText(/^black$/i));
    await userEvent.click(screen.getByRole("button", { name: /create game/i }));

    const route = await screen.findByTestId("game-route");
    expect(createGame).toHaveBeenCalled();
    expect(route).toHaveTextContent("/games/new-id");
    expect(route).toHaveTextContent('"preferredColor":"black"');
  });

  it("shows an error if creating a game fails", async () => {
    setGames([]);
    createGame.mockRejectedValue(new Error("offline"));
    renderPage();

    await typeName("carol");
    await userEvent.click(screen.getByRole("button", { name: /create game/i }));

    expect(
      await screen.findByText(/couldn't create a game/i),
    ).toBeInTheDocument();
  });

  it("joins a game by id", async () => {
    setGames([]);
    renderPage();

    await typeName("carol");
    await userEvent.type(screen.getByLabelText(/^game id$/i), "abc");
    await userEvent.click(screen.getByRole("button", { name: /join by id/i }));

    const route = screen.getByTestId("game-route");
    expect(route).toHaveTextContent("/games/abc");
    expect(route).toHaveTextContent('"playerName":"carol"');
  });
});
