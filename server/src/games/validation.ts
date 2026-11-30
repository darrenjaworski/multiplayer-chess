/**
 * Validation for socket payloads, which arrive as arbitrary JSON from clients.
 * Each parser returns a clean, typed copy (dropping unknown fields) or null.
 * Rejecting non-strings here also stops query-operator injection such as
 * `gameId: { $ne: '' }` before anything reaches MongoDB.
 */

export const MAX_NAME_LENGTH = 30;
const MAX_TOKEN_LENGTH = 100;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SQUARE = /^[a-h][1-8]$/;
export const PROMOTION_PIECES = ['q', 'r', 'b', 'n'] as const;
export const PREFERRED_COLORS = ['white', 'black'] as const;

export type PreferredColor = (typeof PREFERRED_COLORS)[number];

export interface JoinGameRequest {
  gameId: string;
  playerName: string;
  preferredColor?: PreferredColor;
  seatToken?: string;
}

export interface MoveRequest {
  from: string;
  to: string;
  promotion?: (typeof PROMOTION_PIECES)[number];
}

export interface MakeMoveRequest {
  gameId: string;
  move: MoveRequest;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const isGameId = (value: unknown): value is string =>
  typeof value === 'string' && UUID.test(value);

export function parseJoinGame(body: unknown): JoinGameRequest | null {
  if (!isObject(body) || !isGameId(body.gameId)) return null;
  if (typeof body.playerName !== 'string') return null;

  const playerName = body.playerName.trim();
  if (!playerName || playerName.length > MAX_NAME_LENGTH) return null;

  const { preferredColor, seatToken } = body;
  if (
    preferredColor !== undefined &&
    !PREFERRED_COLORS.includes(preferredColor as PreferredColor)
  ) {
    return null;
  }
  if (
    seatToken !== undefined &&
    (typeof seatToken !== 'string' || seatToken.length > MAX_TOKEN_LENGTH)
  ) {
    return null;
  }

  return {
    gameId: body.gameId,
    playerName,
    ...(preferredColor
      ? { preferredColor: preferredColor as PreferredColor }
      : {}),
    ...(typeof seatToken === 'string' && seatToken ? { seatToken } : {}),
  };
}

export function parseMakeMove(body: unknown): MakeMoveRequest | null {
  if (!isObject(body) || !isGameId(body.gameId) || !isObject(body.move)) {
    return null;
  }
  const { from, to, promotion } = body.move;
  if (typeof from !== 'string' || !SQUARE.test(from)) return null;
  if (typeof to !== 'string' || !SQUARE.test(to)) return null;
  if (
    promotion !== undefined &&
    !PROMOTION_PIECES.includes(promotion as MoveRequest['promotion'])
  ) {
    return null;
  }

  return {
    gameId: body.gameId,
    move: {
      from,
      to,
      ...(promotion
        ? { promotion: promotion as MoveRequest['promotion'] }
        : {}),
    },
  };
}

/** A payload that only names a game: leaveGame and resign. */
export function parseGameRef(body: unknown): { gameId: string } | null {
  return isObject(body) && isGameId(body.gameId)
    ? { gameId: body.gameId }
    : null;
}
