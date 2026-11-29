import { Move } from 'chess.js';
import { Game } from '../schemas/game.schema';

export const START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

/** Who sits where in a game. Returned by GET /games. */
export interface GameSummary {
  gameId: string;
  whitePlayer?: string;
  blackPlayer?: string;
}

/** Full game state. Returned by GET /games/:id and broadcast as gameEvent. */
export interface GameState extends GameSummary {
  fen: string;
  history: Move[];
}

export const toSummary = (game: GameSummary): GameSummary => ({
  gameId: game.gameId,
  whitePlayer: game.whitePlayer,
  blackPlayer: game.blackPlayer,
});

export const toState = (game: Game): GameState => ({
  gameId: game.gameId,
  fen: game.fen,
  history: game.history,
  whitePlayer: game.whitePlayer,
  blackPlayer: game.blackPlayer,
});
