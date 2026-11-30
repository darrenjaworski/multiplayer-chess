import { describe, expect, it } from "vitest";
import { needsPromotionChoice } from "../promotion";

// White pawn on b7, black rook on a8: b8 (push) and a8 (capture) promote.
const FEN = "r3k3/1P6/8/8/8/8/8/4K3 w - - 0 1";

describe("needsPromotionChoice", () => {
  it("is true for a promoting push", () => {
    expect(needsPromotionChoice(FEN, "b7", "b8")).toBe(true);
  });

  it("is true for a promoting capture", () => {
    expect(needsPromotionChoice(FEN, "b7", "a8")).toBe(true);
  });

  it("is false when the pawn is dropped on a square it cannot reach", () => {
    expect(needsPromotionChoice(FEN, "b7", "c6")).toBe(false);
  });

  it("is false for ordinary moves", () => {
    expect(needsPromotionChoice(FEN, "e1", "e2")).toBe(false);
  });
});
