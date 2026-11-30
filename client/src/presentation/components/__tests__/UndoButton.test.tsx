import { act, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@emotion/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { theme } from "../../theme/theme";
import { UndoButton } from "../UndoButton";

const renderUndo = (disabled: boolean, handleClick = vi.fn()) => {
  const ui = (d: boolean) => (
    <ThemeProvider theme={theme.dark}>
      <UndoButton handleClick={handleClick} disabled={d} color="w">
        undo last move
      </UndoButton>
    </ThemeProvider>
  );
  const utils = render(ui(disabled));
  return { ...utils, setDisabled: (d: boolean) => utils.rerender(ui(d)) };
};

const button = () => screen.getByTestId("w-undo");

describe("UndoButton", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("runs the handler when clicked", () => {
    const handleClick = vi.fn();
    renderUndo(false, handleClick);
    act(() => button().click());
    expect(handleClick).toHaveBeenCalledOnce();
  });

  it("stays disabled while disabled", () => {
    renderUndo(true);
    expect(button()).toBeDisabled();
  });

  it("is only offered for five seconds", () => {
    renderUndo(false);
    act(() => vi.advanceTimersByTime(4900));
    expect(button()).toBeEnabled();
    act(() => vi.advanceTimersByTime(200));
    expect(button()).toBeDisabled();
  });

  it("offers a fresh five seconds each time it becomes enabled", () => {
    const { setDisabled } = renderUndo(false);
    act(() => vi.advanceTimersByTime(6000));
    expect(button()).toBeDisabled();

    setDisabled(true);
    setDisabled(false);

    expect(button()).toBeEnabled();
    act(() => vi.advanceTimersByTime(4000));
    expect(button()).toBeEnabled();
  });
});
