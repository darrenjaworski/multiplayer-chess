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

export const router = createBrowserRouter(routes, {
  basename:
    (import.meta as any).env.VITE_ENVIRONMENT === "GH"
      ? "/multiplayer-chess"
      : "/",
});
