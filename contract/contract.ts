/**
 * The client/server contract: event names, payloads, REST responses and the
 * limits both sides enforce. Imported by both projects (relative imports),
 * so a change here is type-checked on both sides. Example payloads for the
 * runtime contract tests live in examples.ts. See README.md.
 */

// ---- Shared limits and vocabularies --------------------------------------

/** Longest player name the server accepts. */
export const MAX_NAME_LENGTH = 30;

export const COLORS = ["w", "b"] as const;
export type Color = (typeof COLORS)[number];

export const PREFERRED_COLORS = ["white", "black"] as const;
export type PreferredColor = (typeof PREFERRED_COLORS)[number];

export const PROMOTION_PIECES = ["q", "r", "b", "n"] as const;
export type PromotionPiece = (typeof PROMOTION_PIECES)[number];

export const RESULT_REASONS = [
  "checkmate",
  "stalemate",
  "draw",
  "resignation",
] as const;
export type ResultReason = (typeof RESULT_REASONS)[number];

// ---- Shapes ----------------------------------------------------------------

/** How a finished game ended. `winner` is null for draws. */
export interface GameResult {
  winner: Color | null;
  reason: ResultReason;
}

/**
 * A move as the server reports it. The server sends chess.js moves, which
 * carry more fields; these are the ones clients may rely on.
 */
export interface ContractMove {
  color: Color;
  from: string;
  to: string;
  san: string;
}

/** Who sits where in a game. Returned by GET /games and POST /games. */
export interface GameSummary {
  gameId: string;
  whitePlayer?: string;
  blackPlayer?: string;
}

/** Full game state. Broadcast as gameEvent and returned by GET /games/:id. */
export interface GameState extends GameSummary {
  fen: string;
  history: ContractMove[];
  /** Present once the game is over. */
  result?: GameResult;
}

/** A move a client asks to play. */
export interface MoveRequest {
  from: string;
  to: string;
  promotion?: PromotionPiece;
}

// ---- Socket.IO events ----------------------------------------------------

export interface JoinGamePayload {
  gameId: string;
  playerName: string;
  preferredColor?: PreferredColor;
  /** Presented to reclaim a seat taken earlier. */
  seatToken?: string;
}

/** A payload that only names a game: leaveGame and resign. */
export interface GameRefPayload {
  gameId: string;
}

export interface MakeMovePayload {
  gameId: string;
  move: MoveRequest;
}

export interface PlayerAssignedPayload {
  gameId: string;
  /** null for spectators. */
  color: Color | null;
  /** Sent once, to the player who took the seat. */
  seatToken?: string;
}

export interface InvalidMovePayload {
  gameId: string;
  move: MoveRequest;
  reason: string;
}

export interface InvalidRequestPayload {
  event: ClientEvent;
  reason?: string;
}

export const CLIENT_EVENTS = {
  joinGame: "joinGame",
  leaveGame: "leaveGame",
  makeMove: "makeMove",
  resign: "resign",
} as const;
export type ClientEvent = (typeof CLIENT_EVENTS)[keyof typeof CLIENT_EVENTS];

export const SERVER_EVENTS = {
  gameEvent: "gameEvent",
  playerAssigned: "playerAssigned",
  invalidMove: "invalidMove",
  invalidRequest: "invalidRequest",
  gameNotFound: "gameNotFound",
  /** Payload-free hint to refetch GET /games?status=open. */
  openGamesChanged: "openGamesChanged",
} as const;
export type ServerEvent = (typeof SERVER_EVENTS)[keyof typeof SERVER_EVENTS];

/** Socket.IO event map for messages a client sends. */
export interface ClientToServerEvents {
  joinGame: (payload: JoinGamePayload) => void;
  leaveGame: (payload: GameRefPayload) => void;
  makeMove: (payload: MakeMovePayload) => void;
  resign: (payload: GameRefPayload) => void;
}

/** Socket.IO event map for messages the server sends. */
export interface ServerToClientEvents {
  gameEvent: (payload: GameState) => void;
  playerAssigned: (payload: PlayerAssignedPayload) => void;
  invalidMove: (payload: InvalidMovePayload) => void;
  invalidRequest: (payload: InvalidRequestPayload) => void;
  gameNotFound: (payload: GameRefPayload) => void;
  openGamesChanged: () => void;
}
