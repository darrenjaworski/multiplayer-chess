import {
  act,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ThemeProvider } from "@emotion/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MAX_NAME_LENGTH } from "../../api/contract";
import { useJoinGame } from "../../hooks/useJoinGame";
import { useOpenGames } from "../../hooks/useOpenGames";
import { PromotionModal } from "../../presentation/components/PromotionModal";
import { OnlineGame } from "../../presentation/pages/OnlineGame";
import { OpenGames } from "../../presentation/pages/OpenGames";
import { theme } from "../../presentation/theme/theme";
import { SocketIOProvider } from "../../providers/SocketIOProvider";
import {
  RESULT_REASONS,
  startOnlineGame,
} from "../../state-management/slices/game";
import {
  SocketEvents,
  playMove,
  receiveGameState,
  resignGame,
} from "../../state-management/slices/gameSockets";
import { contract, socketMismatches } from "../../test-config/contract";
import { createRealStore } from "../../test-config/realStore";

const { socket } = vi.hoisted(() => {
  const { EventEmitter } = require("events");
  const emitter = new EventEmitter();
  const outbound = vi.fn();
  return {
    socket: Object.assign(emitter, {
      outbound,
      receive: emitter.emit.bind(emitter),
      emit: outbound,
      connected: true,
    }),
  };
});
vi.mock("../../providers/socket", () => ({ socket }));
vi.mock("use-sound", () => ({ default: () => [() => {}] }));

const { clientToServer, serverToClient } = contract.socket;
const GAME_ID = clientToServer.joinGame.example.gameId;

/** The payload of the last outbound emit of `event`. */
const sent = (event: string) =>
  [...socket.outbound.mock.calls].reverse().find(([e]) => e === event)?.[1];

const onlineStore = () => {
  const store = createRealStore();
  store.dispatch(startOnlineGame(GAME_ID));
  return store;
};

const wrapper =
  (store = onlineStore()) =>
  ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>{children}</Provider>
  );

describe("client/server contract (client side)", () => {
  beforeEach(() => {
    socket.outbound.mockClear();
    socket.removeAllListeners();
    localStorage.clear();
  });

  describe("vocabulary", () => {
    it("knows exactly the events in the contract", () => {
      expect(Object.values(SocketEvents).sort()).toEqual(
        [...Object.keys(clientToServer), ...Object.keys(serverToClient)].sort(),
      );
    });

    it("shares the limits and result reasons", () => {
      expect(MAX_NAME_LENGTH).toBe(contract.constants.maxPlayerNameLength);
      expect([...RESULT_REASONS]).toEqual(contract.constants.resultReasons);
    });

    it("offers exactly the contract's promotion pieces", async () => {
      const promoted: string[] = [];
      render(
        <Provider store={createRealStore()}>
          <ThemeProvider theme={theme.dark}>
            <PromotionModal
              isOpen
              handleClose={() => {}}
              promotePiece={(piece) => promoted.push(piece)}
            />
          </ThemeProvider>
        </Provider>,
      );
      for (const choice of screen
        .getByTestId("promotion-modal")
        .querySelectorAll("svg")) {
        await userEvent.click(choice);
      }
      expect(promoted.sort()).toEqual(
        [...contract.constants.promotionPieces].sort(),
      );
    });

    it("caps both name fields at the shared limit", () => {
      const store = onlineStore();
      render(
        <Provider store={store}>
          <ThemeProvider theme={theme.dark}>
            <MemoryRouter
              initialEntries={["/games", `/games/${GAME_ID}`]}
              initialIndex={0}
            >
              <Routes>
                <Route path="/games" element={<OpenGames />} />
              </Routes>
            </MemoryRouter>
          </ThemeProvider>
        </Provider>,
      );
      expect(screen.getByLabelText(/your name/i)).toHaveAttribute(
        "maxLength",
        String(contract.constants.maxPlayerNameLength),
      );
    });

    it("caps the shared-link name prompt at the shared limit", () => {
      render(
        <Provider store={onlineStore()}>
          <ThemeProvider theme={theme.dark}>
            <MemoryRouter initialEntries={[`/games/${GAME_ID}`]}>
              <Routes>
                <Route path="/games/:id" element={<OnlineGame />} />
              </Routes>
            </MemoryRouter>
          </ThemeProvider>
        </Provider>,
      );
      expect(screen.getByLabelText(/your name/i)).toHaveAttribute(
        "maxLength",
        String(contract.constants.maxPlayerNameLength),
      );
    });
  });

  describe("what the client sends", () => {
    it("joinGame, with a colour preference and seat token", () => {
      localStorage.setItem(
        `seatToken:${GAME_ID}`,
        clientToServer.joinGame.example.seatToken,
      );
      renderHook(
        () =>
          useJoinGame({
            gameId: GAME_ID,
            playerName: "Alice",
            preferredColor: "white",
          }),
        { wrapper: wrapper() },
      );
      expect(
        socketMismatches("clientToServer", "joinGame", sent("joinGame")),
      ).toEqual([]);
    });

    it("joinGame without the optional fields, then leaveGame", () => {
      const { unmount } = renderHook(
        () => useJoinGame({ gameId: GAME_ID, playerName: "Alice" }),
        { wrapper: wrapper() },
      );
      expect(
        socketMismatches("clientToServer", "joinGame", sent("joinGame")),
      ).toEqual([]);

      unmount();
      expect(
        socketMismatches("clientToServer", "leaveGame", sent("leaveGame")),
      ).toEqual([]);
    });

    it("makeMove", () => {
      const store = onlineStore();
      store.dispatch(playMove({ from: "e2", to: "e4" }));
      expect(
        socketMismatches("clientToServer", "makeMove", sent("makeMove")),
      ).toEqual([]);
    });

    it("resign", () => {
      const store = onlineStore();
      store.dispatch(resignGame());
      expect(
        socketMismatches("clientToServer", "resign", sent("resign")),
      ).toEqual([]);
    });
  });

  describe("what the client accepts from the server", () => {
    it("gameEvent: applies the position, players and result", () => {
      const store = onlineStore();
      store.dispatch(receiveGameState(serverToClient.gameEvent.example));

      const { game } = store.getState();
      expect(game.history.map((m) => m.san)).toEqual(["e4"]);
      expect(game.players.map((p) => p.username).sort()).toEqual([
        "Alice",
        "Bob",
      ]);
      expect(game.result).toEqual(serverToClient.gameEvent.example.result);
    });

    it("playerAssigned: records the colour and remembers the seat token", () => {
      const store = onlineStore();
      render(<SocketIOProvider>{null}</SocketIOProvider>, {
        wrapper: wrapper(store),
      });

      act(() => {
        socket.receive("playerAssigned", serverToClient.playerAssigned.example);
      });

      expect(store.getState().gameSockets.localColor).toBe("w");
      expect(localStorage.getItem(`seatToken:${GAME_ID}`)).toBe(
        serverToClient.playerAssigned.example.seatToken,
      );
    });

    it("invalidMove: reported without breaking the game", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      render(<SocketIOProvider>{null}</SocketIOProvider>, {
        wrapper: wrapper(),
      });

      act(() => {
        socket.receive("invalidMove", serverToClient.invalidMove.example);
      });

      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining(serverToClient.invalidMove.example.reason),
      );
      warn.mockRestore();
    });

    it("gameNotFound: marks the game as missing", () => {
      const { result } = renderHook(
        () => useJoinGame({ gameId: GAME_ID, playerName: "Alice" }),
        { wrapper: wrapper() },
      );
      act(() => {
        socket.receive("gameNotFound", serverToClient.gameNotFound.example);
      });
      expect(result.current.notFound).toBe(true);
    });

    it("REST open games and openGamesChanged: lists who is waiting", async () => {
      const openGames = contract.rest["GET /games?status=open"].example;
      const fetchMock = vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => openGames,
      }));
      vi.stubGlobal("fetch", fetchMock);

      const { result } = renderHook(() => useOpenGames());
      await waitFor(() =>
        expect(result.current.games).toEqual([
          { gameId: GAME_ID, playerName: "Alice", openColor: "b" },
        ]),
      );

      act(() => {
        socket.receive(
          "openGamesChanged",
          serverToClient.openGamesChanged.example,
        );
      });
      await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
      vi.unstubAllGlobals();
    });
  });
});
