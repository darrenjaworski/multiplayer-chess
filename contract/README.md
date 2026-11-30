# Client/server contract

`contract.json` is the single description of what the client and server send each other: every Socket.IO event in each direction, the REST responses, and the limits both sides enforce.

Each side keeps its own TypeScript types, and tests on both sides fail if the code drifts from this file:

- **Server:** `server/src/contract.spec.ts` checks event names, limits and that the validators accept every client example; `server/test/contract.e2e-spec.ts` runs a real game and checks every message and REST response the server sends.
- **Client:** `client/src/contract/__tests__/contract.test.tsx` checks event names and limits, captures what the client sends, and feeds the server examples through the client's handlers.

## How payloads are matched

- Top-level fields must match the example exactly: a field the example doesn't have fails, so nothing leaks unnoticed. Fields listed in `optional` may be missing.
- Nested objects must contain the example's fields and may carry more (chess.js moves have many fields; the client only relies on these).
- Values must have the example's type; `null` is accepted where the example has a value (a draw's `winner` is `null`).

## Changing the contract

Change `contract.json` and both sides in the same commit. CI runs both projects' checks whenever this folder changes.
