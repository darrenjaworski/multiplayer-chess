import {
  createAsyncThunk,
  createSlice,
  PayloadAction,
  ThunkAction,
  UnknownAction,
} from "@reduxjs/toolkit";
import { Chess, type Color, type Move, type Piece } from "chess.js";
import { socket } from "../../providers/socket";
import { RootState } from "../store";
import {
  addCaptured,
  getGameId,
  getIsEndgame,
  GameResult,
  getIsOnlineGame,
  startOnlineGame,
  syncRemoteGame,
  toPlainMove,
  updateGame,
} from "./game";

/** Socket event names, mirrored in server/src/gateway/gateway.ts. */
export const SocketEvents = {
  joinGame: "joinGame",
  leaveGame: "leaveGame",
  makeMove: "makeMove",
  resign: "resign",
  gameEvent: "gameEvent",
  playerAssigned: "playerAssigned",
  invalidMove: "invalidMove",
  gameNotFound: "gameNotFound",
  /** Payload-free hint to refetch GET /games?status=open. */
  openGamesChanged: "openGamesChanged",
} as const;

export interface MoveAttempt {
  from: string;
  to: string;
  promotion?: string;
}

/** The authoritative game state the server broadcasts. */
export interface ServerGameState {
  gameId: string;
  fen: string;
  history: Move[];
  whitePlayer?: string;
  blackPlayer?: string;
  /** Present once the game is over. */
  result?: GameResult;
}

interface GameSocketState {
  isConnected: boolean;
  /** Seat assigned by the server: a color, null for spectators, undefined before joining. */
  localColor: Color | null | undefined;
}

export const initialState: GameSocketState = {
  isConnected: false,
  localColor: undefined,
};

export const GameSocketSlice = createSlice({
  name: "gameSocket",
  initialState,
  reducers: {
    connected: (state) => {
      state.isConnected = true;
    },
    disconnected: (state) => {
      state.isConnected = false;
    },
    assignedColor: (state, action: PayloadAction<Color | null>) => {
      state.localColor = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(startOnlineGame, (state) => {
      state.localColor = undefined;
    });
  },
});

export const { connected, disconnected, assignedColor } =
  GameSocketSlice.actions;

export const getLocalColor = (state: RootState) => state.gameSockets.localColor;

/** Sends a move to the server. Local games never leave the browser. */
export const sendMove = createAsyncThunk(
  "gameSocket/sendMove",
  async (move: MoveAttempt, thunkAPI) => {
    const state = thunkAPI.getState() as RootState;
    if (!getIsOnlineGame(state)) return;
    socket.emit(SocketEvents.makeMove, { gameId: getGameId(state), move });
  },
);

/**
 * Validates and applies a move from the board. Online games apply it
 * optimistically and send it to the server, whose broadcast is authoritative.
 * Resolves to the move played, or null if it was illegal.
 */
export const playMove =
  (
    attempt: MoveAttempt,
  ): ThunkAction<Move | null, RootState, unknown, UnknownAction> =>
  (dispatch, getState) => {
    if (getIsEndgame(getState())) return null;
    const game = new Chess(getState().game.fen);

    let move: Move;
    try {
      move = toPlainMove(game.move(attempt));
    } catch {
      return null; // chess.js throws on illegal moves
    }

    if (move.captured) {
      const captured: Piece = {
        color: move.color === "w" ? "b" : "w",
        type: move.captured,
      };
      dispatch(addCaptured(captured));
    }
    dispatch(updateGame({ fen: game.fen(), move }));
    dispatch(sendMove(attempt));
    return move;
  };

/** Resigns this player's online game; the server records the result. */
export const resignGame =
  (): ThunkAction<void, RootState, unknown, UnknownAction> =>
  (_dispatch, getState) => {
    const state = getState();
    if (!getIsOnlineGame(state)) return;
    socket.emit(SocketEvents.resign, { gameId: getGameId(state) });
  };

/** Applies a server broadcast, seating players relative to this client. */
export const receiveGameState = createAsyncThunk(
  "gameSocket/receiveGameState",
  async (payload: ServerGameState, thunkAPI) => {
    const state = thunkAPI.getState() as RootState;
    if (payload.gameId !== getGameId(state)) return;
    thunkAPI.dispatch(
      syncRemoteGame({
        history: payload.history,
        whitePlayer: payload.whitePlayer,
        blackPlayer: payload.blackPlayer,
        result: payload.result,
        localColor: getLocalColor(state) ?? null,
      }),
    );
  },
);
