import type { GameState, GameSummary } from '../../../contract/contract';
import { Game } from '../schemas/game.schema';

export {
  RESULT_REASONS,
  type GameResult,
  type GameState,
  type GameSummary,
} from '../../../contract/contract';

export const START_FEN =
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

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
  ...(game.result ? { result: game.result } : {}),
});
