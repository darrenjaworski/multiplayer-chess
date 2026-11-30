import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createRealStore } from "../../../test-config/realStore";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { darkBoardKeys } from "../../theme/theme";
import { OptionsSelector } from "../SettingsSelector";

const renderSettings = () => {
  const store = createRealStore();
  renderComponentWithStore(<OptionsSelector />, store);
  return store;
};

describe("settings controls", () => {
  it("starts with sound effects off", () => {
    const store = renderSettings();
    expect(store.getState().settings.soundEffects).toBe(false);
    expect(
      screen.getByRole("button", { name: "turn sound effects on" }),
    ).toBeInTheDocument();
  });

  it("turns sound effects on and back off", async () => {
    const store = renderSettings();

    await userEvent.click(
      screen.getByRole("button", { name: "turn sound effects on" }),
    );
    expect(store.getState().settings.soundEffects).toBe(true);

    await userEvent.click(
      screen.getByRole("button", { name: "turn sound effects off" }),
    );
    expect(store.getState().settings.soundEffects).toBe(false);
  });

  it("cycles through every dark board theme and wraps around", async () => {
    const store = renderSettings();
    const start = store.getState().theme.darkBoard;
    const seen = [start];

    for (let i = 0; i < darkBoardKeys.length; i++) {
      await userEvent.click(
        screen.getByRole("button", { name: /board theme$/ }),
      );
      seen.push(store.getState().theme.darkBoard);
    }

    expect(new Set(seen)).toEqual(new Set(darkBoardKeys));
    expect(seen.at(-1)).toBe(start);
  });

  it("switches to light mode, where the board button changes the light board", async () => {
    const store = renderSettings();
    const darkBoard = store.getState().theme.darkBoard;
    const lightBoard = store.getState().theme.lightBoard;

    await userEvent.click(
      screen.getByRole("button", { name: "switch to light mode" }),
    );
    expect(store.getState().theme.currentMode).toBe("light");

    await userEvent.click(screen.getByRole("button", { name: /board theme$/ }));
    expect(store.getState().theme.lightBoard).not.toBe(lightBoard);
    expect(store.getState().theme.darkBoard).toBe(darkBoard);
    expect(
      screen.getByRole("button", { name: "switch to dark mode" }),
    ).toBeInTheDocument();
  });

  it("hides the sound and board buttons away from a game, keeping the mode toggle", () => {
    renderComponentWithStore(
      <OptionsSelector showGameControls={false} />,
      createRealStore(),
    );
    expect(screen.queryByRole("button", { name: /sound effects/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /board theme$/ })).toBeNull();
    expect(
      screen.getByRole("button", { name: "switch to light mode" }),
    ).toBeInTheDocument();
  });
});
