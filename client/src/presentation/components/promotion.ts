import { Chess, Square } from "chess.js";

/**
 * Whether dropping a piece from `from` to `to` is a legal pawn promotion,
 * so the player must choose a piece before the move can be made.
 */
export function needsPromotionChoice(fen: string, from: string, to: string) {
  return new Chess(fen)
    .moves({ square: from as Square, verbose: true })
    .some((move) => move.to === to && move.promotion !== undefined);
}
