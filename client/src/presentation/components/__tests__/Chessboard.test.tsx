import { describe, expect, it } from "vitest";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { Chessboard } from "../Chessboard";

describe("Chessboard", () => {
  it("renders chessboard on screen", () => {
    renderComponentWithStore(<Chessboard id="test-board" />);

    // react-chessboard renders its root as `${id}-board`.
    expect(document.getElementById("test-board-board")).toBeInTheDocument();
  });

  it("draws the theme's pieces on their starting squares", () => {
    renderComponentWithStore(<Chessboard id="test-board" />);

    const e1 = document.querySelector('[data-square="e1"]') as HTMLElement;
    expect(e1.querySelector('[data-testid="light-king"]')).not.toBeNull();
  });
});
