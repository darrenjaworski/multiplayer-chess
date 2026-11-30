# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository layout

Two independent npm projects, each with its own `package.json` and lockfile, plus a root `package.json` that only holds convenience scripts:

- `client/`: React 19 + Vite + Redux Toolkit + Emotion, tested with Vitest + Testing Library (jsdom). Uses `chess.js` for rules and `react-chessboard` for rendering.
- `server/`: NestJS 9 + Socket.IO gateway + Mongoose (MongoDB Atlas), tested with Jest + ts-jest.

Node version is pinned in `.nvmrc` (`lts/krypton`, Node 24). NestJS 12 is ESM-only, and Jest can only load it on Node 24.9 or later.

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
npm run lint                         # eslint + prettier --check
npm run test:report                  # vitest run (single pass, no watch)
npx vitest run src/presentation/components/__tests__/Chessboard.test.tsx   # one file
npx vitest run -t "test name"        # by test name
```

Server (`cd server`):

```bash
npm run start:dev                    # nest watch mode, listens on :8000
npm test                             # jest, picks up src/**/*.spec.ts
npm test -- src/games/gateway.spec.ts  # one file (npm test adds --experimental-vm-modules, which Jest needs to load NestJS 12)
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

Design rules: the server keeps a RESTful API, with Socket.IO used only where seat ownership must be tied to a live connection. The client keeps the simplest flat routing, with paths that mirror the REST resources.

### Client/server contract (`contract/`)

`contract/contract.ts` holds the event names, payload and response types, Socket.IO event maps and shared limits; `contract/examples.ts` has a typed example per message. Both projects import them relatively (the client via `client/src/api/contract.ts`), and both type their sockets with the event maps, so contract changes fail to compile on whichever side drifts. Runtime contract tests check real traffic against the examples: `server/src/contract.spec.ts`, `server/test/contract.e2e-spec.ts` and `client/src/contract/__tests__/contract.test.tsx`. Because the server compiles from the repo root, its build output is `dist/server/src/main.js`. Details in `contract/README.md`.

### Server API (`server/src/games/`)

REST, in `games.controller.ts`:

| Method and path          | Purpose                                                                |
| ------------------------ | ---------------------------------------------------------------------- |
| `GET /games`             | Summaries of all stored games                                          |
| `GET /games?status=open` | Games with one connected player waiting. Any other status returns 400. |
| `POST /games`            | Create an empty game. The server picks the id with `randomUUID`.       |
| `GET /games/:id`         | Full game state, or 404                                                |

Socket.IO, in `gateway.ts`:

- Client to server: `joinGame` (take a seat or spectate), `leaveGame`, `makeMove`, `resign`.
- Server to client: `playerAssigned` (your color, or `null` for spectators, plus a `seatToken` the first time a seat is taken), `invalidRequest` (a payload failed validation), `gameEvent` (authoritative state, sent to the game's room), `invalidMove` (with a `reason`, followed by `gameEvent` so the client resyncs), `gameNotFound`, and `openGamesChanged`. The last carries no payload and tells clients to refetch `GET /games?status=open`.
- Games must exist before anyone joins. Joining an unknown id gets `gameNotFound` and never creates a game.

`seats.service.ts` tracks, in memory, which socket holds which seat. The gateway and controller share it. Taking an empty seat issues a random seat token; the game document stores only its SHA-256 hash (`whiteSeatToken`/`blackSeatToken`, never sent to clients). Presenting the token in `joinGame` reclaims the seat, even after a server restart; a matching name alone never does.

Games expire on their own: each document has an `expiresAt`, and a TTL index on it (`game.schema.ts`) has MongoDB delete the game once it passes. `game-lifetime.ts` sets the windows: 1 hour for a created game nobody sits down in, then 7 days after the latest seat taken or move (spectators don't extend it). `GameCleanupService` backfills `expiresAt` on startup for games saved before expiry existed. Server-written query operators must be wrapped in `mongoose.trusted()`, because `sanitizeFilter` (below) otherwise neutralises them.

Every socket payload goes through `validation.ts` (UUID game ids, trimmed names of at most 30 characters, square names) before any database call, and Mongoose `sanitizeFilter` is on in `main.ts` as a second layer against query-operator injection. Open games are computed from this service, so a server restart empties the list until clients reconnect.

A game's `result` (`{ winner: 'w' | 'b' | null, reason: 'checkmate' | 'stalemate' | 'draw' | 'resignation' }`) is set after a game-ending move or by `resign` (seated players only, once an opponent has joined). Once set, moves and further resignations are rejected; `gameEvent` carries it. The client's `getGameOutcome` selector combines it with local forfeit, timeout and board state, and `CompletionModal` names players by colour.

`makeMove` checks seat ownership and turn order, then validates the move with chess.js. chess.js throws on illegal moves rather than returning `null`. The game is saved to Mongo (`server/src/schemas/game.schema.ts`) and broadcast. The client mirrors the socket event names in `SocketEvents` in `client/src/state-management/slices/gameSockets.ts`.

### Client routing (`client/src/presentation/routing/Routing.tsx`)

A flat `routes` array with no nesting and no route actions: `/` (start), `/local` (setup, then the board, on one page), `/games` (open games, create, join by id), `/games/:id` (online game), and `*` (not found). Both `LocalGame` and `OnlineGame` render the shared `components/GameBoard.tsx`.

### Client state flow

- The Redux store (`client/src/state-management/`) has four slices: `game`, `gameSockets`, `settings` and `theme`. Derived chess state (check, checkmate, endgame, PGN) is computed in selectors from FEN and history.
- `history` is the source of truth. Positions and captured pieces are rebuilt by replaying moves through chess.js.
- `getIsOnlineGame` gates all socket behavior. `startOnlineGame(id)` resets the store for an online game, and `resetGame` returns to a local game.
- Moves go through the `playMove` thunk in `gameSockets.ts`. It applies the move to the store straight away and, for online games, sends `makeMove`. `SocketIOProvider` dispatches `receiveGameState` for each `gameEvent`, which re-seats players relative to this client: you at the bottom, opponent remote.
- `client/src/storage/player.ts` remembers the player's name and each game's seat token in `localStorage` (guarded, since storage can be unavailable). `useJoinGame` sends the stored token; `SocketIOProvider` stores the token from `playerAssigned`. `OnlineGame` asks for a name before joining when it has none, so shared links work.
- REST calls live in `client/src/api/games.ts`. Its base URL comes from `VITE_WEBSOCKETS_URL`, the same server.
- The Socket.IO client is a module-level singleton in `client/src/providers/socket/index.ts`. `useJoinGame` and `useOpenGames` re-run their join or fetch on reconnect.

### Testing helpers (client)

- `client/src/test-config/renderComponentWith.tsx` provides render helpers that wrap components with a `redux-mock-store` store, the Emotion theme, and a router (`renderComponentWithStore`, `renderComponentWithRouter`, `renderAtomWithPropsAndTheme`, and others).
- `client/src/test-config/fakeStores.ts` provides prebuilt mock stores for common positions: black to move, captured pieces, a pawn ready to promote, forfeit, custom players, or any `Chess` instance through `createStoreWithGameState`. Mock stores record dispatched actions but do not run reducers.
- Tests live in `__tests__/` directories next to the code they cover. Newer tests mock the socket with a Node `EventEmitter` via `vi.hoisted` and use `createRealStore()` (`test-config/realStore.ts`) to assert on real reducer output. Router tests mount `routes` with `createMemoryRouter`.

### Committing style

Use conventional commits (`type(scope): summary`, with scope `client`, `server` or `contract`). Keep the discipline on every commit:

- Subject in the imperative, lower case, no trailing period.
- One logical change per commit. Don't mix features, fixes and docs.
- For anything non-trivial, add a body that says why the change was made, not just what changed. Note how it was verified.
- Run the relevant checks (`npm run client:checks` / `npm run server:checks`) before committing.
- Keep the attribution trailers the session provides.
