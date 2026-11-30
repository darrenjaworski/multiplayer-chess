import { Chess, Move, Piece } from "chess.js";
import { configureStore } from "@reduxjs/toolkit";
import {
  initialState as initialGameState,
  Player,
} from "../state-management/slices/game";
import { initialState as initialGameSocketsState } from "../state-management/slices/gameSockets";
import { initialState as initialSettingsState } from "../state-management/slices/settings";
import { initialState as initialThemeState } from "../state-management/slices/theme";
import { appReducer } from "../state-management/appReducer";
import type { RootState } from "../state-management/store";

/**
 * Real stores preloaded with a position. Reducers run, so tests can assert on
 * the resulting state rather than on the actions that were dispatched.
 */
const realStore = (preloadedState: RootState) =>
  configureStore({ reducer: appReducer, preloadedState });

export type FakeStore = ReturnType<typeof realStore>;

export const initialRootState: RootState = {
  game: {
    ...initialGameState,
  },
  theme: {
    ...initialThemeState,
  },
  settings: {
    ...initialSettingsState,
  },
  gameSockets: {
    ...initialGameSocketsState,
  },
};

export function createDefaultStore() {
  return realStore({ ...initialRootState });
}

export function createStoreWithBlackTurn() {
  return realStore({
    ...initialRootState,
    game: {
      ...initialRootState.game,
      turn: "b",
    },
  });
}

export function createStoreWithCapturedPieces(captured: Piece[]) {
  return realStore({
    ...initialRootState,
    game: {
      ...initialRootState.game,
      captured,
    },
  });
}

export function createStoreWithHistory() {
  return realStore({
    ...initialRootState,
    game: {
      ...initialRootState.game,
      mode: initialGameState.mode,
      players: [...initialGameState.players],
      playerClockHistory: [],
      fen: "rnbq1b1r/ppp1pkpp/3p4/8/8/5P2/PPPPP2R/RNBQKB2 b Q - 0 6",
      turn: "b",
      captured: [
        {
          color: "w",
          type: "p",
        },
        {
          color: "b",
          type: "p",
        },
        {
          color: "w",
          type: "n",
        },
        {
          color: "w",
          type: "p",
        },
        {
          color: "b",
          type: "n",
        },
      ],
      history: [
        {
          color: "w",
          piece: "n",
          from: "g1",
          to: "f3",
          san: "Nf3",
          flags: "n",
        } as any,
        {
          color: "b",
          piece: "n",
          from: "g8",
          to: "f6",
          san: "Nf6",
          flags: "n",
        } as any,
        {
          color: "w",
          piece: "p",
          from: "g2",
          to: "g4",
          san: "g4",
          flags: "b",
        } as any,
        {
          color: "b",
          piece: "n",
          from: "f6",
          to: "g4",
          san: "Nxg4",
          flags: "c",
          captured: "p",
        } as any,
        {
          color: "w",
          piece: "n",
          from: "f3",
          to: "e5",
          san: "Ne5",
          flags: "n",
        } as any,
        {
          color: "b",
          piece: "p",
          from: "d7",
          to: "d6",
          san: "d6",
          flags: "n",
        } as any,
        {
          color: "w",
          piece: "n",
          from: "e5",
          to: "f7",
          san: "Nxf7",
          flags: "c",
          captured: "p",
        } as any,
        {
          color: "b",
          piece: "k",
          from: "e8",
          to: "f7",
          san: "Kxf7",
          flags: "c",
          captured: "n",
        } as any,
        {
          color: "w",
          piece: "p",
          from: "f2",
          to: "f3",
          san: "f3",
          flags: "n",
        } as any,
        {
          color: "b",
          piece: "n",
          from: "g4",
          to: "h2",
          san: "Nxh2",
          flags: "c",
          captured: "p",
        } as any,
        {
          color: "w",
          piece: "r",
          from: "h1",
          to: "h2",
          san: "Rxh2",
          flags: "c",
          captured: "n",
        } as any,
      ],
    },
  });
}

export function createStoreWithGameState(gameState: Chess) {
  const gameHistory = gameState.history({ verbose: true }) as Move[];
  const captured = gameHistory.reduce(
    (capturedList: Piece[], move: Move): Piece[] => {
      if (move?.captured) {
        const capturedPiece: Piece = {
          type: move.captured,
          color: move.color === "w" ? "w" : "b",
        };
        capturedList.push(capturedPiece);
      }
      return capturedList;
    },
    [],
  );

  return realStore({
    ...initialRootState,
    game: {
      ...initialGameState,
      mode: initialGameState.mode,
      players: [...initialGameState.players],
      playerClockHistory: [],
      turn: gameState.turn(),
      fen: gameState.fen(),
      history: gameState.history({ verbose: true }) as Move[],
      captured,
    },
  });
}

export function createStoreWithPlayers(players: Player[]) {
  return realStore({
    ...initialRootState,
    game: {
      ...initialGameState,
      players: [...players],
    },
  });
}
