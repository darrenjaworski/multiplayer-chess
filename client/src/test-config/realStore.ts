import { configureStore } from "@reduxjs/toolkit";
import { appReducer } from "../state-management/appReducer";

/** A store running the real reducers, for tests that assert on resulting state. */
export function createRealStore() {
  return configureStore({ reducer: appReducer });
}
