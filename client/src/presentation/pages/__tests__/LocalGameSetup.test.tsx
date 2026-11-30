import { ThemeProvider } from "@emotion/react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { describe, expect, it, vi } from "vitest";
import { createRealStore } from "../../../test-config/realStore";
import { theme } from "../../theme/theme";
import { LocalGameSetup } from "../LocalGameSetup";

const renderSetup = (onStart = vi.fn()) => {
  const store = createRealStore();
  render(
    <Provider store={store}>
      <ThemeProvider theme={theme.dark}>
        <LocalGameSetup onStart={onStart} />
      </ThemeProvider>
    </Provider>,
  );
  return { store, onStart };
};

describe("LocalGameSetup", () => {
  it("shows two name inputs and a start button", () => {
    renderSetup();
    expect(screen.getByLabelText(/white player name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/black player name/i)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /start game/i }),
    ).toBeInTheDocument();
  });

  it("centers the form and uses the styled Button", () => {
    renderSetup();
    const form = screen.getByTestId("local-game-setup-form");
    const formStyle = window.getComputedStyle(form);
    expect(formStyle.display).toBe("flex");
    expect(formStyle.flexDirection).toBe("column");
    expect(formStyle.alignItems).toBe("center");

    const startButton = screen.getByRole("button", { name: /start game/i });
    const buttonStyle = window.getComputedStyle(startButton);
    // 0.75rem 1rem, resolved to pixels as browsers (and jsdom 31+) report it
    expect(buttonStyle.padding).toBe("12px 16px");
    expect(buttonStyle.border).toMatch(/solid/);
  });

  it("stores the players and calls onStart", async () => {
    const { store, onStart } = renderSetup();
    await userEvent.type(screen.getByLabelText(/white player name/i), "Alice");
    await userEvent.type(screen.getByLabelText(/black player name/i), "Bob");
    await userEvent.click(screen.getByRole("button", { name: /start game/i }));

    expect(onStart).toHaveBeenCalled();
    expect(store.getState().game.players.map((p) => p.username)).toEqual([
      "Alice",
      "Bob",
    ]);
  });

  it("keeps a name left blank (or only spaces) empty", async () => {
    const { store, onStart } = renderSetup();
    await userEvent.type(screen.getByLabelText(/white player name/i), "   ");
    await userEvent.click(screen.getByRole("button", { name: /start game/i }));

    expect(onStart).toHaveBeenCalled();
    expect(store.getState().game.players.map((p) => p.username)).toEqual([
      "",
      "",
    ]);
  });

  it("trims the names players type", async () => {
    const { store } = renderSetup();
    await userEvent.type(screen.getByLabelText(/white player name/i), "  Ann ");
    await userEvent.click(screen.getByRole("button", { name: /start game/i }));

    expect(store.getState().game.players[0].username).toBe("Ann");
  });
});
