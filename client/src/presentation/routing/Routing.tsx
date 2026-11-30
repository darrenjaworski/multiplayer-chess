import { createBrowserRouter, RouteObject } from "react-router-dom";
import { NotFound } from "../pages/NotFound";
import { Start } from "../pages/Start";

/** Shown while a lazily loaded page's code downloads on first visit. */
const Loading = () => <p role="status">Loading…</p>;

/**
 * Flat on purpose: one route per page. /games mirrors the server's REST resource.
 * The start and not-found pages are eager; game pages load on demand, so the
 * board, drag-and-drop and lobby code stay out of the first download.
 */
export const routes: RouteObject[] = [
  { path: "/", element: <Start /> },
  {
    path: "/local",
    lazy: () =>
      import("../pages/LocalGame").then((m) => ({ Component: m.LocalGame })),
    HydrateFallback: Loading,
  },
  {
    path: "/games",
    lazy: () =>
      import("../pages/OpenGames").then((m) => ({ Component: m.OpenGames })),
    HydrateFallback: Loading,
  },
  {
    path: "/games/:id",
    lazy: () =>
      import("../pages/OnlineGame").then((m) => ({ Component: m.OnlineGame })),
    HydrateFallback: Loading,
  },
  { path: "*", element: <NotFound /> },
];

/** Routes that show a board, and so the sound and board-theme controls. */
export const gameScreenPaths = ["/local", "/games/:id"];

// BASE_URL is Vite's `base`, so routing follows wherever the app is served.
export const router = createBrowserRouter(routes, {
  basename: import.meta.env.BASE_URL,
});
