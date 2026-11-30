import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { playSounds } from "../../../state-management/slices/settings";
import { createRealStore } from "../../../test-config/realStore";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { piecePromotionSound } from "../../soundEffects";
import { PromotionModal } from "../PromotionModal";

const { played } = vi.hoisted(() => ({ played: [] as string[] }));
vi.mock("use-sound", () => ({
  default: (src: string) => [() => played.push(src)],
}));

describe("PromotionModal", () => {
  it.each([
    [0, "q"],
    [1, "b"],
    [2, "n"],
    [3, "r"],
  ])(
    "choice %i promotes to %s and plays the promotion sound",
    async (index, piece) => {
      played.length = 0;
      const promotePiece = vi.fn();
      const store = createRealStore();
      store.dispatch(playSounds(true)); // sound effects default to off
      renderComponentWithStore(
        <PromotionModal
          isOpen
          handleClose={vi.fn()}
          promotePiece={promotePiece}
        />,
        store,
      );

      const choices = screen
        .getByTestId("promotion-modal")
        .querySelectorAll("svg");
      expect(choices).toHaveLength(4);
      await userEvent.click(choices[index]);

      expect(promotePiece).toHaveBeenCalledWith(piece);
      expect(played).toEqual([piecePromotionSound]);
    },
  );
});
