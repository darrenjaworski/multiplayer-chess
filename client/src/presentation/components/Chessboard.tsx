import styled from "@emotion/styled";
import { Chess, Move, Square } from "chess.js";
import type { PromotionPiece } from "../../api/contract";
import { useState } from "react";
import {
  PieceDropHandlerArgs,
  Chessboard as ReactChessboard,
  SquareHandlerArgs,
  defaultAlphaNotationStyle,
  defaultNumericNotationStyle,
} from "react-chessboard";
import useSound from "use-sound";
import { useAppDispatch, useAppSelector } from "../../state-management/hooks";
import {
  GameTypes,
  PlayerType,
  getFEN,
  getGameType,
  getIsEndgame,
  getPlayerInTurn,
} from "../../state-management/slices/game";
import { playMove } from "../../state-management/slices/gameSockets";
import { getShouldPlaySounds } from "../../state-management/slices/settings";
import { movePieceSound, pieceCaptureSound } from "../soundEffects";
import { useBoardTheme } from "../theme/theme";
import { CompletionModal } from "./CompletionModal";
import { PromotionModal } from "./PromotionModal";
import { needsPromotionChoice } from "./promotion";

export interface ChessboardProps {
  id?: string;
  boardOrientation?: "white" | "black";
}

// react-chessboard 5 fills its container, so the container sets the size.
const BoardFrame = styled.div`
  width: min(90vw, 560px);
  margin: 0 auto;
`;

interface MoveTo extends Move {
  to: Square;
}

interface PromotionFromTo {
  from: Square | null;
  to: Square | null;
}

const initialPromotionFromTo: PromotionFromTo = {
  from: null,
  to: null,
};

export const Chessboard = ({
  id = "chessboard",
  boardOrientation = "white",
}: ChessboardProps) => {
  const gameFEN = useAppSelector(getFEN);
  const isEndgame = useAppSelector(getIsEndgame);
  const shouldPlaySounds = useAppSelector(getShouldPlaySounds);
  const dispatch = useAppDispatch();
  const [playPieceMove] = useSound(movePieceSound);
  const [playPieceCapture] = useSound(pieceCaptureSound);
  const playerInTurn = useAppSelector(getPlayerInTurn);
  const gameType = useAppSelector(getGameType);

  const disableMoves =
    playerInTurn?.type !== PlayerType.humanLocal ||
    gameType === GameTypes.observer;

  const [promotionFromTo, setPromotionFromTo] = useState<PromotionFromTo>(
    initialPromotionFromTo,
  );
  const [isPromotionModalOpen, setPromotionModalOpen] = useState(false);
  const [validMoveStyles, setValidMoveStyles] = useState<
    Partial<Record<Square, Record<string, string | number>>>
  >({});
  const [isCompletionModalOpen, setCompletionModalOpen] = useState(isEndgame);

  // Open the completion dialog when the game ends (adjusting state during
  // render, as React recommends, instead of in an effect).
  const [wasEndgame, setWasEndgame] = useState(isEndgame);
  if (isEndgame !== wasEndgame) {
    setWasEndgame(isEndgame);
    if (isEndgame) setCompletionModalOpen(true);
  }

  const clearValidMovesStyles = (): void => {
    if (Object.keys(validMoveStyles).length === 0) return;
    setValidMoveStyles({});
  };

  const handleMouseOver = ({ square: hovered }: SquareHandlerArgs) => {
    if (disableMoves) return;
    const square = hovered as Square;
    const localGame = new Chess(gameFEN);
    const moves = localGame.moves({ square, verbose: true }) as MoveTo[];
    if (moves.length === 0) return;
    const initialHintStyles: Partial<
      Record<Square, Record<string, string | number>>
    > = {
      [square]: {
        background: "rgba(255, 255, 0, 0.4)",
      },
    };
    const hintStyles = moves.reduce(
      (
        validMoves: Partial<Record<Square, Record<string, string | number>>>,
        move: MoveTo,
      ) => {
        const moveToPiece = localGame.get(move.to);
        const squarePiece = localGame.get(square);
        const moveCanCapture =
          moveToPiece && squarePiece && moveToPiece.color !== squarePiece.color;
        validMoves[move.to] = {
          background: moveCanCapture
            ? "radial-gradient(circle, rgba(255,255,255,.5) 85%, transparent 85%)"
            : "radial-gradient(circle, rgba(0,0,0,.5) 25%, transparent 25%)",
          borderRadius: "50%",
        };
        return validMoves;
      },
      initialHintStyles,
    );
    setValidMoveStyles(hintStyles);
  };

  const handleMouseOut = () => clearValidMovesStyles();

  const handlePieceDrop = ({
    sourceSquare: from,
    targetSquare: to,
  }: PieceDropHandlerArgs): boolean => {
    // targetSquare is null when the piece is dropped off the board
    if (disableMoves || !to) return false;
    const sourceSquare = from as Square;
    const targetSquare = to as Square;
    const canPromote = needsPromotionChoice(
      gameFEN,
      sourceSquare,
      targetSquare,
    );
    if (canPromote) {
      setPromotionFromTo({ from: sourceSquare, to: targetSquare });
      setPromotionModalOpen(true);
      return false;
    }
    return commitMove(sourceSquare, targetSquare);
  };

  const commitMove = (
    sourceSquare: Square,
    targetSquare: Square,
    promotion: PromotionPiece | null = null,
    playSound: boolean = true,
  ): boolean => {
    const move = dispatch(
      playMove({
        from: sourceSquare,
        to: targetSquare,
        ...(promotion ? { promotion } : {}),
      }),
    );
    if (!move) return false;
    if (shouldPlaySounds && move.captured) {
      playPieceCapture();
    } else if (shouldPlaySounds && playSound) {
      playPieceMove();
    }
    clearValidMovesStyles();
    return true;
  };

  const handlePromotionSelection = (piece: PromotionPiece) => {
    setPromotionModalOpen(false);
    const { from, to } = promotionFromTo;
    if (!from || !to) return;
    commitMove(from, to, piece, false);
    setPromotionFromTo({ from: null, to: null });
  };

  const handlePromotionModalClose = () => {
    setPromotionModalOpen(false);
  };

  const boardTheme = useBoardTheme();

  return (
    <>
      <CompletionModal
        handleClose={() => setCompletionModalOpen(false)}
        isOpen={isCompletionModalOpen}
      />
      <PromotionModal
        handleClose={handlePromotionModalClose}
        isOpen={isPromotionModalOpen}
        promotePiece={handlePromotionSelection}
      />
      <BoardFrame>
        <ReactChessboard
          options={{
            id,
            position: gameFEN,
            boardOrientation,
            allowDragging: !disableMoves,
            onPieceDrop: handlePieceDrop,
            onMouseOverSquare: handleMouseOver,
            onMouseOutSquare: handleMouseOut,
            squareStyles: validMoveStyles,
            darkSquareStyle: boardTheme.customDarkSquareStyle,
            lightSquareStyle: boardTheme.customLightSquareStyle,
            pieces: boardTheme.customPieces,
            // Colour comes from the board; layout (corner position, size) from
            // the library defaults. Setting only the colour hid the labels.
            numericNotationStyle: defaultNumericNotationStyle,
            alphaNotationStyle: defaultAlphaNotationStyle,
            darkSquareNotationStyle: boardTheme.notation.onDarkSquare,
            lightSquareNotationStyle: boardTheme.notation.onLightSquare,
          }}
        />
      </BoardFrame>
    </>
  );
};
