import type { CSSProperties } from "react";
import type { PieceRenderObject } from "react-chessboard";

export interface BoardTheme {
  customDarkSquareStyle: Record<string, string>;
  customLightSquareStyle: Record<string, string>;
  /** Coordinate (a-h, 1-8) colours, as react-chessboard notation styles. */
  notation: {
    onDarkSquare: CSSProperties;
    onLightSquare: CSSProperties;
  };
  /** Piece renderers in react-chessboard's `pieces` option format. */
  customPieces: PieceRenderObject;
  colors: BoardColors;
}

export interface Boards {
  [key: string]: BoardTheme;
}

export type AvailableIconTypes = "Fa" | "Gi";

/** What a board defines; pieces are shared across boards (see generateTheme). */
export interface BoardOptions {
  lightSquare: string;
  darkSquare: string;
  /** Coordinate text on light and dark squares; each needs 4.5:1 contrast. */
  coordOnLight: string;
  coordOnDark: string;
  iconType?: AvailableIconTypes;
}

export interface BoardColors {
  lightSquare: string;
  darkSquare: string;
  coordOnLight: string;
  coordOnDark: string;
  lightPieces: string;
  lightPiecesOutline: string;
  darkPieces: string;
  darkPiecesOutline: string;
}
