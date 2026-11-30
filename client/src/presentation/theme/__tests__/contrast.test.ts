import { describe, expect, it } from "vitest";
import { contrastRatio } from "../contrast";

describe("contrastRatio (WCAG 2)", () => {
  it("is 21:1 for black on white, in either order", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });

  it("is 1:1 for a colour against itself", () => {
    expect(contrastRatio("#5e548e", "#5e548e")).toBeCloseTo(1, 5);
  });

  it("matches a known reference pair", () => {
    // WCAG's grey reference: #777777 on white is about 4.48:1.
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
});
