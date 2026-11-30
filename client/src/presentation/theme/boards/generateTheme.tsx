import { PieceSymbol } from "chess.js";
import type { PieceRenderObject } from "react-chessboard";
import {
  FaChessBishop,
  FaChessKing,
  FaChessKnight,
  FaChessPawn,
  FaChessQueen,
  FaChessRook,
} from "react-icons/fa";
import {
  GiChessBishop,
  GiChessKing,
  GiChessKnight,
  GiChessPawn,
  GiChessQueen,
  GiChessRook,
} from "react-icons/gi";
import { IconType } from "react-icons/lib";
import { PieceToEnglishMap } from "../../components/GameHistory";
import { BoardOptions, BoardTheme } from "../@types/BoardTheme";

interface IconMap {
  Fa: PieceToIcon;
  Gi: PieceToIcon;
}

type PieceToIcon = {
  [key in Pieces]: IconType;
};

export const iconMap: IconMap = {
  Fa: {
    wB: FaChessBishop,
    wK: FaChessKing,
    wN: FaChessKnight,
    wR: FaChessRook,
    wQ: FaChessQueen,
    wP: FaChessPawn,
    bB: FaChessBishop,
    bK: FaChessKing,
    bN: FaChessKnight,
    bR: FaChessRook,
    bQ: FaChessQueen,
    bP: FaChessPawn,
  },
  Gi: {
    wB: GiChessBishop,
    wK: GiChessKing,
    wN: GiChessKnight,
    wR: GiChessRook,
    wQ: GiChessQueen,
    wP: GiChessPawn,
    bB: GiChessBishop,
    bK: GiChessKing,
    bN: GiChessKnight,
    bR: GiChessRook,
    bQ: GiChessQueen,
    bP: GiChessPawn,
  },
};

/**
 * Fills the square and centres the icon in it, so pieces sit in the middle
 * of their squares (and inside the hover hint circle, which is centred too).
 */
const centeredInSquare = {
  width: "100%",
  aspectRatio: "1 / 1",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
} as const;

/**
 * One piece set for every board: ivory and ink, each outlined in the other's
 * colour like a printed set, so pieces stay visible on both square colours.
 */
export const PIECE_COLORS = { light: "#F7F3EA", dark: "#1C1D22" } as const;

const outline = (color: string) =>
  `drop-shadow(0 0 1px ${color}) drop-shadow(0 0 0.5px ${color})`;

export const generateTheme = (options: BoardOptions): BoardTheme => {
  const iconType = options.iconType ?? "Fa";
  const pieceProps = {
    light: {
      size: scaleSize(),
      color: PIECE_COLORS.light,
      style: { filter: outline(PIECE_COLORS.dark) },
    },
    dark: {
      size: scaleSize(),
      color: PIECE_COLORS.dark,
      style: { filter: outline(PIECE_COLORS.light) },
    },
  };

  const customPieces = Object.keys(iconMap[iconType]).reduce((pieces, key) => {
    const Element: IconType = iconMap[iconType][key as Pieces];
    const isLightPiece = key.charAt(0) === "w";
    const pieceKey = key.charAt(1).toLowerCase() as PieceSymbol;
    const englishName = PieceToEnglishMap[pieceKey];
    const props = isLightPiece ? pieceProps.light : pieceProps.dark;

    pieces[key] = () => (
      <div style={centeredInSquare}>
        <Element
          {...props}
          data-testid={`${isLightPiece ? "light" : "dark"}-${englishName}`}
        />
      </div>
    );
    return pieces;
  }, {} as PieceRenderObject);

  return {
    customDarkSquareStyle: { backgroundColor: options.darkSquare },
    customLightSquareStyle: { backgroundColor: options.lightSquare },
    notation: {
      onDarkSquare: { color: options.coordOnDark },
      onLightSquare: { color: options.coordOnLight },
    },
    customPieces,
    colors: {
      lightSquare: options.lightSquare,
      darkSquare: options.darkSquare,
      coordOnLight: options.coordOnLight,
      coordOnDark: options.coordOnDark,
      lightPieces: PIECE_COLORS.light,
      lightPiecesOutline: PIECE_COLORS.dark,
      darkPieces: PIECE_COLORS.dark,
      darkPiecesOutline: PIECE_COLORS.light,
    },
  };
};

function scaleSize() {
  const ratio = 3.5 / 560;
  const boardSize = Math.min(window.innerWidth * 0.9, 560);
  return `${ratio * boardSize}rem`;
}

// Define local type for Pieces if needed
export type Pieces =
  | "wK"
  | "wQ"
  | "wR"
  | "wB"
  | "wN"
  | "wP"
  | "bK"
  | "bQ"
  | "bR"
  | "bB"
  | "bN"
  | "bP";
