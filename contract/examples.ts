/**
 * Example payloads for the runtime contract tests. `satisfies` makes the
 * compiler check each example against the contract's types, and the tests
 * check real traffic against these examples (rules in README.md).
 */
import type {
  GameRefPayload,
  GameState,
  GameSummary,
  InvalidMovePayload,
  InvalidRequestPayload,
  JoinGamePayload,
  MakeMovePayload,
  PlayerAssignedPayload,
} from "./contract";

const GAME_ID = "3c6012dd-8a8a-478c-ad93-d869a3bdf778";
const SEAT_TOKEN = "Q2hlc3Mtc2VhdC10b2tlbi1leGFtcGxl";

export interface ContractExample<T = unknown> {
  example: T;
  /** Top-level fields that may be missing. */
  optional?: string[];
}

const gameEvent = {
  example: {
    gameId: GAME_ID,
    fen: "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1",
    history: [{ color: "w", from: "e2", to: "e4", san: "e4" }],
    whitePlayer: "Alice",
    blackPlayer: "Bob",
    result: { winner: "w", reason: "resignation" },
  } satisfies GameState,
  optional: ["whitePlayer", "blackPlayer", "result"],
};

export const examples = {
  clientToServer: {
    joinGame: {
      example: {
        gameId: GAME_ID,
        playerName: "Alice",
        preferredColor: "white",
        seatToken: SEAT_TOKEN,
      } satisfies JoinGamePayload,
      optional: ["preferredColor", "seatToken"],
    },
    leaveGame: { example: { gameId: GAME_ID } satisfies GameRefPayload },
    makeMove: {
      example: {
        gameId: GAME_ID,
        move: { from: "e2", to: "e4" },
      } satisfies MakeMovePayload,
    },
    resign: { example: { gameId: GAME_ID } satisfies GameRefPayload },
  },
  serverToClient: {
    gameEvent,
    playerAssigned: {
      example: {
        gameId: GAME_ID,
        color: "w",
        seatToken: SEAT_TOKEN,
      } satisfies PlayerAssignedPayload,
      optional: ["seatToken"],
    },
    invalidMove: {
      example: {
        gameId: GAME_ID,
        move: { from: "e7", to: "e5" },
        reason: "not your turn",
      } satisfies InvalidMovePayload,
    },
    invalidRequest: {
      example: {
        event: "resign",
        reason: "no opponent yet",
      } satisfies InvalidRequestPayload,
      optional: ["reason"],
    },
    gameNotFound: { example: { gameId: GAME_ID } satisfies GameRefPayload },
    openGamesChanged: { example: null },
  },
  rest: {
    "POST /games": {
      status: 201,
      example: { gameId: GAME_ID } satisfies GameSummary,
      optional: ["whitePlayer", "blackPlayer"],
    },
    "GET /games?status=open": {
      status: 200,
      example: [
        { gameId: GAME_ID, whitePlayer: "Alice" },
      ] satisfies GameSummary[],
      optional: ["whitePlayer", "blackPlayer"],
    },
    "GET /games/:id": { status: 200, ...gameEvent },
  },
} as const;
