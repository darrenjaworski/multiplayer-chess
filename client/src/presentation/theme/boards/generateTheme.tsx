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
import {
  BoardOptions,
  BoardTheme,
  CustomPiecesColors,
} from "../@types/BoardTheme";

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

// TODO refactor to generate all icons so you can switch icons on the fly like other settings
export const generateTheme = (options: BoardOptions): BoardTheme => {
  const piecesColor: CustomPiecesColors = {
    dark: options.darkPieces,
    light: options.lightPieces,
  };

  const lightPiecesProps = {
    size: scaleSize(),
    color: piecesColor.light,
  };
  const darkPiecesProps = {
    size: scaleSize(),
    color: piecesColor.dark,
  };

  const customPieces = Object.keys(iconMap[options.iconType]).reduce(
    (pieces, key) => {
      const iconTypeKey = options.iconType;
      const iconType = iconMap[iconTypeKey];
      const elementTypeKey = key as Pieces;

      const Element: IconType = iconType[elementTypeKey];

      const isLightPiece = key.charAt(0) === "w";
      const pieceKey = key.charAt(1).toLowerCase() as unknown as PieceSymbol;
      const englishNameFromAbbreviation = PieceToEnglishMap[pieceKey];

      const props = isLightPiece ? lightPiecesProps : darkPiecesProps;

      const CustomPieceKey = key as unknown as Pieces;
      pieces[CustomPieceKey] = () => {
        return (
          <div style={centeredInSquare}>
            <Element
              {...props}
              data-testid={`${
                isLightPiece ? "light" : "dark"
              }-${englishNameFromAbbreviation}`}
            />
          </div>
        );
      };
      return pieces;
    },
    {} as PieceRenderObject,
  );

  return {
    customDarkSquareStyle: {
      backgroundColor: options.darkSquareBackground,
    },
    customLightSquareStyle: {
      backgroundColor: options.lightSquareBackground,
    },
    customPieces,
    colors: {
      lightPieces: piecesColor.light,
      darkPieces: piecesColor.dark,
      darkSquare: options.darkSquareBackground,
      lightSquare: options.lightSquareBackground,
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
