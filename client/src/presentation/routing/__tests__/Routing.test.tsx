import { ThemeProvider } from "@emotion/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { createMemoryRouter, RouterProvider } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { createRealStore } from "../../../test-config/realStore";
import { theme } from "../../theme/theme";
import { routes } from "../Routing";

const { socket } = vi.hoisted(() => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { EventEmitter } = require("events");
  const emitter = new EventEmitter();
  return { socket: Object.assign(emitter, { emit: vi.fn() }) };
});
vi.mock("../../../providers/socket", () => ({ socket }));
vi.mock("../../../api/games", () => ({
  fetchOpenGames: () => new Promise(() => {}),
  createGame: vi.fn(),
}));

const renderAt = (path: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <Provider store={createRealStore()}>
      <ThemeProvider theme={theme.dark}>
        <RouterProvider router={router} />
      </ThemeProvider>
    </Provider>,
  );
  return router;
};

describe("routes", () => {
  it("has exactly the start, local, games, game and not-found routes", () => {
    expect(routes.map((route) => route.path)).toEqual([
      "/",
      "/local",
      "/games",
      "/games/:id",
      "*",
    ]);
    expect(routes.every((route) => !route.children)).toBe(true);
  });

  it("goes from the start page to local play", async () => {
    const router = renderAt("/");
    await userEvent.click(
      screen.getByRole("button", { name: /play locally/i }),
    );
    expect(
      await screen.findByLabelText(/white player name/i),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe("/local");
  });

  it("goes from the start page to online play", async () => {
    const router = renderAt("/");
    await userEvent.click(screen.getByRole("button", { name: /play online/i }));
    expect(
      await screen.findByRole("heading", { name: /open games/i }),
    ).toBeVisible();
    expect(router.state.location.pathname).toBe("/games");
  });

  it("does not offer computer play until it exists", () => {
    renderAt("/");
    expect(screen.queryByText(/computer/i)).not.toBeInTheDocument();
  });

  it("opens an online game by id", async () => {
    localStorage.setItem("playerName", "Alice");
    renderAt("/games/abc");
    expect(await screen.findByTestId("game")).toBeInTheDocument();
  });

  it("loads the game pages on demand and keeps the start page eager", () => {
    const lazyPaths = routes.filter((r) => r.lazy).map((r) => r.path);
    const eagerPaths = routes.filter((r) => r.element).map((r) => r.path);

    expect(lazyPaths).toEqual(["/local", "/games", "/games/:id"]);
    expect(eagerPaths).toEqual(["/", "*"]);
  });

  it("shows not found for unknown paths", () => {
    renderAt("/game/abc");
    expect(screen.getByText(/uh oh/i)).toBeInTheDocument();
  });
});
