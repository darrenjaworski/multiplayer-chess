import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BoardOptions } from "../../@types/BoardTheme";
import { PIECE_COLORS, generateTheme } from "../generateTheme";

const options: BoardOptions = {
  lightSquare: "#f8f9fa",
  darkSquare: "#6c757d",
  coordOnLight: "#34495E",
  coordOnDark: "#FFFFFF",
};

describe("generateTheme", () => {
  it("maps square and coordinate colours from the board's options", () => {
    const theme = generateTheme(options);

    expect(theme.customLightSquareStyle).toEqual({
      backgroundColor: "#f8f9fa",
    });
    expect(theme.customDarkSquareStyle).toEqual({ backgroundColor: "#6c757d" });
    expect(theme.notation).toEqual({
      onDarkSquare: { color: "#FFFFFF" },
      onLightSquare: { color: "#34495E" },
    });
  });

  it("uses one ivory-and-ink piece set, outlined for contrast", () => {
    const theme = generateTheme(options);
    expect(theme.colors.lightPieces).toBe(PIECE_COLORS.light);
    expect(theme.colors.darkPieces).toBe(PIECE_COLORS.dark);
    expect(theme.colors.lightPiecesOutline).toBe(PIECE_COLORS.dark);
    expect(theme.colors.darkPiecesOutline).toBe(PIECE_COLORS.light);
  });

  it("renders each piece with its test id", () => {
    const theme = generateTheme(options);
    const WhiteKing = theme.customPieces.wK;
    const BlackQueen = theme.customPieces.bQ;

    render(<WhiteKing />);
    render(<BlackQueen />);

    expect(screen.getByTestId("light-king")).toBeInTheDocument();
    expect(screen.getByTestId("dark-queen")).toBeInTheDocument();
  });
});
