# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Two independent npm projects, each with its own `package.json` and lockfile, plus a root `package.json` that only holds convenience scripts:

- `client/`: React 19 + Vite + Redux Toolkit + Emotion, tested with Vitest + Testing Library (jsdom). Uses `chess.js` for rules and `react-chessboard` for rendering.
- `server/`: NestJS 9 + Socket.IO gateway + Mongoose (MongoDB Atlas), tested with Jest + ts-jest.

Node version is pinned in `.nvmrc` (`lts/jod`).

## Commands

From the repo root:

```bash
npm run client:checks   # client type-check (tsc --noEmit) + vitest run
npm run server:checks   # server type-check + jest
npm run all             # install + checks for both
```

Client (`cd client`):

```bash
npm run dev                          # vite dev server
npm run build                        # production build to client/dist
npm run tsc                          # type-check only
npm run test:report                  # vitest run (single pass, no watch)
npx vitest run src/presentation/components/__tests__/Chessboard.test.tsx   # one file
npx vitest run -t "test name"        # by test name
```

Server (`cd server`):

```bash
npm run start:dev                    # nest watch mode, listens on :8000
npm test                             # jest, picks up src/**/*.spec.ts
npx jest src/gateway/gateway.spec.ts # one file
npm run test:e2e                     # jest with test/jest-e2e.json
npm run lint                         # eslint --fix
npm run format                       # prettier
```

## Environment

- `client/.env.local`: `VITE_WEBSOCKETS_URL` (e.g. `http://localhost:8000`). `VITE_ENVIRONMENT=GH` switches the router basename to `/multiplayer-chess` for GitHub Pages.
- `server/.env`: `MONGO_USER`, `MONGO_PW`, `MONGO_DB` (Atlas host). These are interpolated into a `mongodb+srv://` URI in `server/src/app.module.ts`, so the server will not start without a reachable Atlas cluster.

## Workflow expectations (from `.github/copilot-instructions.md`)

- Practice TDD: write a failing test for the change, implement the minimum to pass, then refactor.
- After any logic change in `client/`, run `npm run client:checks` from the root. After any logic change in `server/`, run `npm run server:checks` from the root.

CI runs the same checks (`.github/workflows/client-static-checks.yml`, `server-static-checks.yml`). Pushes touching `client/src` or `client/public` deploy the client build to GitHub Pages (`gh-pages.yml`).

## Architecture

### Client state flow

- Redux store (`client/src/state-management/`) has four slices: `game` (FEN, history, captured pieces, players, clock history, mode/type, forfeit/timeout), `gameSockets` (connection flag + `sendGameUpdate` thunk), `settings`, and `theme`. Most derived chess state (check, checkmate, endgame result, PGN) is computed in selectors by building a `Chess` instance from the stored FEN/history, not stored directly.
- The `game` slice rebuilds positions by replaying `history` SAN moves through `chess.js` (`loadFromHistory`, `undoMove`, `getPGN`), so `history` is the source of truth and `fen` follows from it.
- `GameTypes` (`humanVsHumanLocal`, `humanVsHumanRemote`, `humanVsAi`, `observer`) gates socket behavior: `SocketIOProvider` and `useJoinGame` skip socket listeners and join/leave emits for local games.
- The Socket.IO client is a module-level singleton in `client/src/providers/socket/index.ts`, created at import time from `VITE_WEBSOCKETS_URL`.
- Moving a piece (`Chessboard.tsx` `commitMove`) validates locally with `chess.js`, dispatches `addCaptured`, then emits `makeMove` and dispatches `sendGameUpdate` (which emits `gameUpdate`). The board's FEN and history update when the server broadcasts `gameEvent` back and `SocketIOProvider` dispatches `loadFromHistory`. The move does not take effect in Redux until the server replies.
- Routing (`presentation/routing/Routing.tsx`): `/` start, `/join`, `/game/local` (setup) → `/game/local/play`, and `/game/:id`. `Game.tsx` keeps the URL in sync with `state.game.id` and redirects local play back to setup if player names are missing.
- Presentation is organized as `presentation/{atoms,components,pages,theme,soundEffects}`. Board color themes live in `theme/boards/*` and go through `generateTheme`. Light/dark app themes are passed through Emotion's `ThemeProvider`.

### Server

- A single WebSocket gateway, `server/src/gateway/gateway.ts` (`@WebSocketGateway({ cors: true })` on port 8000), uses Socket.IO rooms keyed by `gameId`:
  - `joinGame`: find or create a `Game` document, assign the player to white or black based on `preferredColor`, join the room, and broadcast `gameEvent`.
  - `leaveGame`: leave the room.
  - `gameUpdate`: rebroadcast the client payload to the room, then upsert it into Mongo. The server does not validate it.
  - `makeMove`: validate with `chess.js` against the stored FEN, persist, and broadcast `gameEvent`. Emits `invalidMove` to the sender on failure.
- Mongo schema: `server/src/schemas/game.schema.ts` (`gameId`, `fen`, `history: Move[]`, optional `whitePlayer`/`blackPlayer`).
- Event names on the client and server are plain strings that must match: `joinGame`, `leaveGame`, `gameUpdate`, `makeMove`, `gameEvent`, `invalidMove`.

### Testing helpers (client)

- `client/src/test-config/renderComponentWith.tsx` provides render helpers that wrap components with a `redux-mock-store` store, the Emotion theme, and a router (`renderComponentWithStore`, `renderComponentWithRouter`, `renderAtomWithPropsAndTheme`, and others).
- `client/src/test-config/fakeStores.ts` provides prebuilt mock stores for common positions: black to move, captured pieces, a pawn ready to promote, forfeit, custom players, or any `Chess` instance through `createStoreWithGameState`. Mock stores record dispatched actions but do not run reducers.
- Tests live in `__tests__/` directories next to the code they cover. Socket tests use `socket.io-mock`.
