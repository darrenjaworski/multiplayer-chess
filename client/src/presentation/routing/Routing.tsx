import { createBrowserRouter, RouteObject } from "react-router-dom";
import { LocalGame } from "../pages/LocalGame";
import { NotFound } from "../pages/NotFound";
import { OnlineGame } from "../pages/OnlineGame";
import { OpenGames } from "../pages/OpenGames";
import { Start } from "../pages/Start";

/** Flat on purpose: one route per page. /games mirrors the server's REST resource. */
export const routes: RouteObject[] = [
  { path: "/", element: <Start /> },
  { path: "/local", element: <LocalGame /> },
  { path: "/games", element: <OpenGames /> },
  { path: "/games/:id", element: <OnlineGame /> },
  { path: "*", element: <NotFound /> },
];

// BASE_URL is Vite's `base`, so routing follows wherever the app is served.
export const router = createBrowserRouter(routes, {
  basename: import.meta.env.BASE_URL,
});
