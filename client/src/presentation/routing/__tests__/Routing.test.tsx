import { ThemeProvider } from "@emotion/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, useLocation, useRoutes } from "react-router-dom";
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

// useRoutes inside a MemoryRouter renders the same route table without the
// data router, whose navigation builds Requests that jsdom's AbortSignal breaks.
const App = () => {
  const element = useRoutes(routes);
  const location = useLocation();
  return (
    <>
      <output data-testid="pathname">{location.pathname}</output>
      {element}
    </>
  );
};

const renderAt = (path: string) =>
  render(
    <Provider store={createRealStore()}>
      <ThemeProvider theme={theme.dark}>
        <MemoryRouter initialEntries={[path]}>
          <App />
        </MemoryRouter>
      </ThemeProvider>
    </Provider>
  );

const pathname = () => screen.getByTestId("pathname").textContent;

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
    renderAt("/");
    await userEvent.click(
      screen.getByRole("button", { name: /play locally/i }),
    );
    expect(
      await screen.findByLabelText(/white player name/i)
    ).toBeInTheDocument();
    expect(pathname()).toBe("/local");
  });

  it("goes from the start page to online play", async () => {
    renderAt("/");
    await userEvent.click(screen.getByRole("button", { name: /play online/i }));
    expect(
      await screen.findByRole("heading", { name: /open games/i })
    ).toBeVisible();
    expect(pathname()).toBe("/games");
  });

  it("does not offer computer play until it exists", () => {
    renderAt("/");
    expect(screen.queryByText(/computer/i)).not.toBeInTheDocument();
  });

  it("opens an online game by id", () => {
    renderAt("/games/abc");
    expect(screen.getByTestId("game")).toBeInTheDocument();
  });

  it("shows not found for unknown paths", () => {
    renderAt("/game/abc");
    expect(screen.getByText(/uh oh/i)).toBeInTheDocument();
  });
});
