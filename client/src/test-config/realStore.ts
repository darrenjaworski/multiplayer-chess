import { configureStore } from "@reduxjs/toolkit";
import { Chess } from "chess.js";
import type { PromotionPiece } from "../api/contract";
import { appReducer } from "../state-management/appReducer";
import { playMove } from "../state-management/slices/gameSockets";

/** A store running the real reducers, for tests that assert on resulting state. */
export function createRealStore() {
  return configureStore({ reducer: appReducer });
}

/** Plays moves in standard notation through the app's own playMove thunk. */
export function playSans(
  store: ReturnType<typeof createRealStore>,
  ...sans: string[]
) {
  const chess = new Chess(store.getState().game.fen);
  for (const san of sans) {
    const { from, to, promotion } = chess.move(san);
    store.dispatch(
      playMove({
        from,
        to,
        // chess.js types promotion as any piece; only these four occur.
        ...(promotion ? { promotion: promotion as PromotionPiece } : {}),
      }),
    );
  }
}
