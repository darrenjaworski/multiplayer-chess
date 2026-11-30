import { act, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRealStore } from "../../../test-config/realStore";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { PlayerCountdown } from "../PlayerCountdown";

const remaining = () =>
  screen.getByTestId("player-w-countdown-remaining").textContent;

describe("PlayerCountdown ticking", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("counts down one second per second on the player's turn", () => {
    renderComponentWithStore(
      <PlayerCountdown color="w" turn startTime={65} />,
      createRealStore(),
    );
    expect(remaining()).toBe("1:05");

    act(() => vi.advanceTimersByTime(3000));

    expect(remaining()).toBe("1:02");
  });

  it("stands still when it is not the player's turn", () => {
    renderComponentWithStore(
      <PlayerCountdown color="w" turn={false} startTime={65} />,
      createRealStore(),
    );

    act(() => vi.advanceTimersByTime(3000));

    expect(remaining()).toBe("1:05");
  });

  it("ends the game once when time runs out, and stops at zero", () => {
    const store = createRealStore();
    const dispatch = vi.spyOn(store, "dispatch");
    renderComponentWithStore(
      <PlayerCountdown color="w" turn startTime={2} />,
      store,
    );

    act(() => vi.advanceTimersByTime(10_000));

    expect(remaining()).toBe("00");
    expect(store.getState().game.playerTimeout).toBe(true);
    const timeouts = dispatch.mock.calls.filter(
      ([action]) =>
        (action as { type?: string }).type === "game/updatePlayerTimeout",
    );
    expect(timeouts).toHaveLength(1);
  });
});
