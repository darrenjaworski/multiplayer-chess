import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { createStoreWithHistory } from "../../../test-config/fakeStores";
import { renderComponentWithStore } from "../../../test-config/renderComponentWith";
import { GameTicker } from "../GameTicker";

describe("GameTicker", () => {
  it("displays message when no pgn for the game", () => {
    renderComponentWithStore(<GameTicker />);
    const PGNTicker = screen.getByTestId("pgn-ticker");

    expect(PGNTicker).toHaveTextContent("pgn will display here");
  });

  it("renders pgn when game has history", () => {
    const storeWithHistory = createStoreWithHistory();
    renderComponentWithStore(<GameTicker />, storeWithHistory);
    const PGNTicker = screen.getByTestId("pgn-ticker");

    expect(PGNTicker).toHaveTextContent(/^1\. Nf3 Nf6 2\. g4 Nxg4/);
    expect(PGNTicker).not.toHaveTextContent("[");
  });

  it("disables the full history button until a move is played", () => {
    renderComponentWithStore(<GameTicker />);
    const showHistoryButton = screen.getByTitle("show game history details");

    expect(showHistoryButton).toBeDisabled();
  });

  it("opens the full move history and closes it again", async () => {
    renderComponentWithStore(<GameTicker />, createStoreWithHistory());

    await userEvent.click(screen.getByTitle("show game history details"));
    const history = screen.getByTestId("full-history-modal");
    expect(history).toHaveTextContent(/knight/i);

    await userEvent.click(screen.getByTitle("close history modal"));
    expect(screen.queryByTestId("full-history-modal")).not.toBeInTheDocument();
  });
});
