import { createSelector, createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { Color, Move, Piece } from "chess.js";
import { Chess, DEFAULT_POSITION as startingFEN } from "chess.js";
import { RootState } from "./../store";
import { createSelector as createSelectorMemo } from "./selectors";

type MoveElapsed = {
  history: Move;
  elapsed: number;
  remaining: number;
};

export enum PlayerType {
  humanLocal,
  humanRemote,
  aiLocal,
  aiRemote,
}

export interface Player {
  username: string;
  eloScore: number;
  color: Color;
  type: PlayerType;
}

export enum GameModes {
  untimed,
  lightning,
  speedy,
  slowpoke,
}

export const GAME_MODES = [
  { key: GameModes.untimed, label: "untimed", time: undefined },
  { key: GameModes.lightning, label: "lightning (5 min)", time: 300 },
  { key: GameModes.speedy, label: "speedy (10 min)", time: 600 },
  { key: GameModes.slowpoke, label: "slow poke (15 min)", time: 900 },
];

export enum GameTypes {
  humanVsHumanLocal,
  humanVsAi,
  humanVsHumanRemote,
  observer,
}

/** How a game ended. `winner` is null for draws. Mirrors the server's GameResult. */
export interface GameResult {
  winner: Color | null;
  reason: "checkmate" | "stalemate" | "draw" | "resignation";
}

/** A finished game's outcome, including local-only timeouts. */
export interface GameOutcome {
  winner: Color | null;
  reason: GameResult["reason"] | "timeout";
}

export interface GameState {
  id: string;
  fen: string;
  turn: Color;
  captured: Piece[];
  history: Move[];
  playerClockHistory: MoveElapsed[];
  players: Player[];
  mode: GameModes;
  type: GameTypes;
  playerTimeout: boolean;
  playerForfeit: Color | null;
  /** The server's result for an online game; null while in progress. */
  result: GameResult | null;
}

export const initialState: GameState = {
  // The server assigns ids (POST /games); local games never need one.
  id: "",
  fen: startingFEN,
  turn: "w",
  captured: [],
  history: [],
  playerClockHistory: [],
  players: [
    { username: "foo", eloScore: 1, color: "w", type: PlayerType.humanLocal },
    { username: "bar", eloScore: 2, color: "b", type: PlayerType.humanLocal },
  ],
  mode: GameModes.untimed,
  type: GameTypes.humanVsHumanLocal,
  playerTimeout: false,
  playerForfeit: null,
  result: null,
};

export interface UpdateGamePayload {
  fen: string;
  move: Move;
}

export const WAITING_FOR_OPPONENT = "waiting for opponent…";

export interface SyncRemoteGamePayload {
  history: Move[];
  whitePlayer?: string;
  blackPlayer?: string;
  /** The seat this client holds, or null when spectating. */
  localColor: Color | null;
  result?: GameResult;
}

const capturedFromHistory = (history: Move[]): Piece[] =>
  history
    .filter((move) => move.captured)
    .map((move) => ({
      color: move.color === "w" ? "b" : "w",
      type: move.captured!,
    }));

/**
 * chess.js returns Move class instances; Redux state must hold plain objects.
 * Copies the data fields and leaves the class's helper methods behind.
 */
export const toPlainMove = (move: Move): Move => {
  const {
    color,
    from,
    to,
    piece,
    captured,
    promotion,
    flags,
    san,
    lan,
    before,
    after,
  } = move;
  return {
    color,
    from,
    to,
    piece,
    flags,
    san,
    lan,
    before,
    after,
    ...(captured ? { captured } : {}),
    ...(promotion ? { promotion } : {}),
  } as Move;
};

const plainHistory = (game: Chess): Move[] =>
  game.history({ verbose: true }).map(toPlainMove);

const replay = (history: Move[]) => {
  const game = new Chess();
  history.forEach((move) => game.move(move.san));
  return game;
};

const remotePlayer = (
  color: Color,
  username: string | undefined,
  localColor: Color | null,
): Player => ({
  username: username || WAITING_FOR_OPPONENT,
  eloScore: 0,
  color,
  type: color === localColor ? PlayerType.humanLocal : PlayerType.humanRemote,
});

export const GameSlice = createSlice({
  name: "game",
  initialState,
  reducers: {
    updateGame: (state, action: PayloadAction<UpdateGamePayload>) => {
      const game = new Chess(action.payload.fen);
      const updatedHistory = action.payload.move
        ? [...state.history, toPlainMove(action.payload.move)]
        : [...state.history];

      state.fen = game.fen();
      state.turn = game.turn();
      state.history = updatedHistory;
    },
    addCaptured: (state, action: PayloadAction<Piece>) => {
      state.captured = [...state.captured, action.payload];
    },
    removeCaptured: (state, action: PayloadAction<Piece>) => {
      const searchPiece = action.payload;
      const firstMatchIndex = [...state.captured].findIndex(
        (piece) =>
          piece.color === searchPiece.color && piece.type === searchPiece.type,
      );
      state.captured = [
        ...state.captured.slice(0, firstMatchIndex),
        ...state.captured.slice(firstMatchIndex + 1),
      ];
    },
    loadFromPGN: (state, action: PayloadAction<string>) => {
      const game = new Chess();
      game.loadPgn(action.payload);

      state.fen = game.fen();
      state.turn = game.turn();
      state.history = plainHistory(game);
    },
    loadFromHistory: (state, action: PayloadAction<Move[]>) => {
      const game = replay(action.payload);

      state.fen = game.fen();
      state.turn = game.turn();
      state.history = plainHistory(game);
      state.captured = capturedFromHistory(state.history);
    },
    syncRemoteGame: (state, action: PayloadAction<SyncRemoteGamePayload>) => {
      const { history, whitePlayer, blackPlayer, localColor, result } =
        action.payload;
      const game = replay(history);

      state.fen = game.fen();
      state.turn = game.turn();
      state.history = plainHistory(game);
      state.captured = capturedFromHistory(state.history);
      state.result = result ?? null;

      // players[0] is drawn at the bottom of the board.
      const white = remotePlayer("w", whitePlayer, localColor);
      const black = remotePlayer("b", blackPlayer, localColor);
      state.players = localColor === "b" ? [black, white] : [white, black];
    },
    startOnlineGame: (_state, action: PayloadAction<string>) => ({
      ...initialState,
      id: action.payload,
      type: GameTypes.humanVsHumanRemote,
      // Nobody may move until the server assigns this client a seat.
      players: [
        remotePlayer("w", undefined, null),
        remotePlayer("b", undefined, null),
      ],
    }),
    updateGameType: (state, action: PayloadAction<GameTypes>) => {
      state.type = action.payload;
    },
    undoMove: (state, _action: PayloadAction<void>) => {
      const game = new Chess();
      [...state.history].forEach((move) => {
        game.move(move.san);
      });
      const lastMove = game.undo();
      if (lastMove?.captured) {
        const capturedColor = lastMove.color === "w" ? "b" : "w";
        const capturedPiece = lastMove.captured;

        const searchPiece = { color: capturedColor, type: capturedPiece };
        const firstMatchIndex = [...state.captured].findIndex(
          (piece) =>
            piece.color === searchPiece.color &&
            piece.type === searchPiece.type,
        );
        state.captured = [
          ...state.captured.slice(0, firstMatchIndex),
          ...state.captured.slice(firstMatchIndex + 1),
        ];
      }

      state.fen = game.fen();
      state.turn = game.turn();
      state.history = plainHistory(game);
    },
    updatePlayerClock: (state, action: PayloadAction<number>) => {
      const fullClockHistory = state.playerClockHistory
        ? [...state.playerClockHistory]
        : [];

      const previousTurn = state.turn === "w" ? "b" : "w";

      const playerClockHistory = fullClockHistory.filter(
        (moveElapsed) => moveElapsed.history.color === previousTurn,
      );

      const latestClockHistory = playerClockHistory.slice(-1)[0];

      let elapsedTime = 0;
      if (latestClockHistory) {
        elapsedTime = latestClockHistory.remaining - action.payload;
      } else if (fullClockHistory.length === 1) {
        elapsedTime = fullClockHistory[0].remaining - action.payload;
      }

      const clockUpdate: MoveElapsed = {
        history: state.history.slice(-1)[0],
        elapsed: elapsedTime,
        remaining: action.payload,
      };

      state.playerClockHistory = [...fullClockHistory, clockUpdate];
    },
    updatePlayers: (state, action: PayloadAction<Player[]>) => {
      state.players = action.payload;
    },
    updateMode: (state, action: PayloadAction<GameModes>) => {
      state.mode = action.payload;
    },
    updatePlayerTimeout: (state, action: PayloadAction<boolean>) => {
      state.playerTimeout = action.payload;
    },
    updatePlayerForfeit: (state, action: PayloadAction<Color>) => {
      state.playerForfeit = action.payload;
    },
    updateId: (state, action: PayloadAction<string>) => {
      state.id = action.payload;
    },
    resetGame: (state, _action: PayloadAction<void>) => {
      const players = state.players;
      return { ...initialState, players: players };
    },
  },
});

export const {
  updateGame,
  addCaptured,
  removeCaptured,
  loadFromPGN,
  loadFromHistory,
  syncRemoteGame,
  startOnlineGame,
  updateGameType,
  undoMove,
  updatePlayerClock,
  updatePlayers,
  updateMode,
  updatePlayerTimeout,
  updatePlayerForfeit,
  resetGame,
  updateId,
} = GameSlice.actions;

export const getGameStarted = (state: RootState) =>
  state.game.history.length > 0;

export const getTurn = (state: RootState) => state.game.turn;

export const getFEN = (state: RootState) => state.game.fen;

export const getHistory = (state: RootState) => state.game.history;

export const getIsEndgame = (state: RootState) => {
  const game = new Chess(state.game.fen);
  return (
    game.isGameOver() ||
    state.game.playerTimeout ||
    state.game.playerForfeit !== null ||
    state.game.result !== null
  );
};

export const getPGN = (state: RootState) => {
  const game = new Chess();
  [...state.game.history].forEach((move) => {
    game.move(move.san);
  });
  return game.pgn();
};

// Memoized selector for captured pieces
export const getCaptured = (color: Color | undefined = undefined) =>
  createSelectorMemo(
    (state: RootState) => state.game.captured,
    (captured) => {
      if (color) {
        return captured.filter((piece: Piece) => piece.color === color);
      }
      return captured;
    },
  );

const opponent = (color: Color): Color => (color === "w" ? "b" : "w");

/**
 * Who won and why, or null while the game is in progress. Online games use
 * the server's result; local games derive it from the board, a forfeit
 * (shown as a resignation) or a timeout of the player on the clock.
 */
export const getGameOutcome = createSelector(
  (state: RootState) => state.game.fen,
  (state: RootState) => state.game.result,
  (state: RootState) => state.game.playerForfeit,
  (state: RootState) => state.game.playerTimeout,
  (fen, result, playerForfeit, playerTimeout): GameOutcome | null => {
    if (result) return result;
    if (playerForfeit) {
      return { winner: opponent(playerForfeit), reason: "resignation" };
    }
    const game = new Chess(fen);
    if (playerTimeout) {
      return { winner: opponent(game.turn()), reason: "timeout" };
    }
    if (game.isCheckmate()) {
      return { winner: opponent(game.turn()), reason: "checkmate" };
    }
    if (game.isStalemate()) return { winner: null, reason: "stalemate" };
    if (game.isDraw()) return { winner: null, reason: "draw" };
    return null;
  },
);

// Memoized selector for end game result
export const getEndGameResult = createSelector(
  (state: RootState) => state.game.fen,
  (state: RootState) => state.game.playerForfeit,
  (state: RootState) => state.game.playerTimeout,
  (fen, playerForfeit, playerTimeout) => {
    const game = new Chess(fen);
    return {
      isDraw: game.isDraw(),
      isStalemate: game.isStalemate(),
      isCheckMate: game.isCheckmate(),
      isForfeit: playerForfeit !== null,
      isPlayerTimeout: playerTimeout,
    };
  },
);

export const getPlayers = (state: RootState) => {
  return state.game.players;
};

export const getGameMode = (state: RootState) => {
  return state.game.mode;
};

export const getGameId = (state: RootState) => {
  return state.game.id;
};

export const getGameType = (state: RootState) => {
  return state.game.type;
};

export const getIsOnlineGame = (state: RootState) =>
  state.game.type === GameTypes.humanVsHumanRemote ||
  state.game.type === GameTypes.observer;

export const getPlayerInTurn = createSelector(
  [getTurn, (state: RootState) => state],
  (turn, state) => {
    return state.game.players.find((player) => player.color === turn);
  },
);

// Memoized selector for color in check
export const getIsColorInCheck = (color: Color) =>
  createSelectorMemo(
    (state: RootState) => state.game.fen,
    (fen) => {
      const game = new Chess(fen);
      if (color === game.turn()) return game.inCheck();
      return false;
    },
  );

// Memoized selector for color in checkmate
export const getIsColorInCheckMate = (color: Color) =>
  createSelectorMemo(
    (state: RootState) => state.game.fen,
    (fen) => {
      const game = new Chess(fen);
      if (!game.isGameOver()) return false;
      if (color === game.turn()) return game.isCheckmate();
      return false;
    },
  );
