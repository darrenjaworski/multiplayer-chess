import type { PieceRenderObject } from "react-chessboard";

export interface BoardTheme {
  customDarkSquareStyle: Record<string, string>;
  customLightSquareStyle: Record<string, string>;
  /** Piece renderers in react-chessboard's `pieces` option format. */
  customPieces: PieceRenderObject;
  colors: BoardColors;
}

export interface Boards {
  [key: string]: BoardTheme;
}

export interface CustomPiecesColors {
  light: string;
  dark: string;
}

export type AvailableIconTypes = "Fa" | "Gi";

export interface BoardOptions {
  lightPieces: string;
  darkPieces: string;
  darkSquareBackground: string;
  lightSquareBackground: string;
  iconType: AvailableIconTypes;
}

interface BoardColors {
  lightPieces: string;
  darkPieces: string;
  darkSquare: string;
  lightSquare: string;
}
