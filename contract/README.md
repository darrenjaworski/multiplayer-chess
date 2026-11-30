# Client/server contract

The single description of what the client and server send each other.

- **`contract.ts`**: event names, payload and response types, Socket.IO event maps, and the limits both sides enforce (name length, colours, promotion pieces, result reasons).
- **`examples.ts`**: an example payload for every message, checked against the types with `satisfies`. The runtime contract tests compare real traffic with these.

Both projects import these files with relative imports. The client goes through `client/src/api/contract.ts`; the server imports them directly. Both sides type their Socket.IO connections with `ClientToServerEvents` and `ServerToClientEvents`, so a wrong event name or payload fails to compile on both sides.

## Tests

Types can't stop a server from sending extra fields at runtime, so tests check real traffic too:

- **Server:** `server/src/contract.spec.ts` checks that every client event has a gateway handler, that the examples cover every event, and that the validators accept the examples. `server/test/contract.e2e-spec.ts` runs a real game and checks every message and REST response the server sends.
- **Client:** `client/src/contract/__tests__/contract.test.tsx` checks the examples cover every event and the UI uses the shared limits, captures what the client sends, and feeds the server examples through the client's handlers.

## How payloads are matched

- Top-level fields must match the example exactly: a field the example doesn't have fails, so nothing leaks unnoticed. Fields listed in `optional` may be missing.
- Nested objects must contain the example's fields and may carry more (chess.js moves have many fields; clients rely only on those in `ContractMove`).
- Values must have the example's type; `null` is accepted where the example has a value (a draw's `winner` is `null`).

## Build setup

- **Server:** `rootDir` is the repository root, so the build writes `dist/server/src/main.js` and `dist/contract/contract.js`. `nest-cli.json` sets `entryFile` to match.
- **Client:** Vite's `server.fs.allow` includes this folder (and only this folder).
- Only TypeScript sources belong here; `.gitignore` keeps compiled output out.
