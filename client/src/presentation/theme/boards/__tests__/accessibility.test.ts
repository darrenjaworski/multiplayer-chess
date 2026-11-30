import { describe, expect, it } from "vitest";
import { contrastRatio } from "../../contrast";
import { theme } from "../../theme";

/** WCAG AA for 13px coordinate text, and for non-text graphics (pieces). */
const TEXT_MIN = 4.5;
const GRAPHIC_MIN = 3;

const boards = [
  ...Object.entries(theme.dark.boards).map(([name, b]) => ({
    mode: "dark",
    name,
    b,
  })),
  ...Object.entries(theme.light.boards).map(([name, b]) => ({
    mode: "light",
    name,
    b,
  })),
];

describe("board themes", () => {
  it("offers two boards for each mode", () => {
    expect(Object.keys(theme.dark.boards)).toEqual(["midnight", "moss"]);
    expect(Object.keys(theme.light.boards)).toEqual(["walnut", "glacier"]);
  });

  describe.each(boards)("$mode board $name", ({ b }) => {
    const { colors } = b;

    it("has readable coordinates on both square colours", () => {
      expect(
        contrastRatio(colors.coordOnDark, colors.darkSquare),
      ).toBeGreaterThanOrEqual(TEXT_MIN);
      expect(
        contrastRatio(colors.coordOnLight, colors.lightSquare),
      ).toBeGreaterThanOrEqual(TEXT_MIN);
    });

    it("draws its coordinates in those colours", () => {
      expect(b.notation.onDarkSquare.color).toBe(colors.coordOnDark);
      expect(b.notation.onLightSquare.color).toBe(colors.coordOnLight);
    });

    // A piece is visible on a square if its fill or its outline stands out.
    const visibility = (fill: string, outline: string, square: string) =>
      Math.max(contrastRatio(fill, square), contrastRatio(outline, square));

    it.each(["lightSquare", "darkSquare"] as const)(
      "keeps both piece colours visible on the %s",
      (square) => {
        expect(
          visibility(
            colors.lightPieces,
            colors.lightPiecesOutline,
            colors[square],
          ),
        ).toBeGreaterThanOrEqual(GRAPHIC_MIN);
        expect(
          visibility(
            colors.darkPieces,
            colors.darkPiecesOutline,
            colors[square],
          ),
        ).toBeGreaterThanOrEqual(GRAPHIC_MIN);
      },
    );
  });
});
