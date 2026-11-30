import type { Color } from "chess.js";
import React, { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../state-management/hooks";
import { getIsOnlineGame } from "../state-management/slices/game";
import {
  assignedColor,
  receiveGameState,
  ServerGameState,
  SocketEvents,
} from "../state-management/slices/gameSockets";
import { setSeatToken } from "../storage/player";
import { socket } from "./socket";

interface SocketIOProviderProps {
  children: React.ReactNode;
}

interface PlayerAssigned {
  gameId: string;
  color: Color | null;
  seatToken?: string;
}

interface InvalidRequest {
  event: string;
  reason?: string;
}

interface InvalidMove {
  gameId: string;
  reason: string;
}

/** Feeds server events into the store while an online game is open. */
export function SocketIOProvider({
  children,
}: Readonly<SocketIOProviderProps>) {
  const dispatch = useAppDispatch();
  const isOnline = useAppSelector(getIsOnlineGame);

  useEffect(() => {
    if (!isOnline) return;

    const onPlayerAssigned = ({ gameId, color, seatToken }: PlayerAssigned) => {
      // Sent once when this browser takes a seat; it reclaims the seat later.
      if (seatToken) setSeatToken(gameId, seatToken);
      dispatch(assignedColor(color));
    };
    const onGameEvent = (state: ServerGameState) =>
      dispatch(receiveGameState(state));
    // The server follows a rejection with a gameEvent that resyncs the board.
    const onInvalidMove = ({ reason }: InvalidMove) =>
      console.warn(`move rejected by server: ${reason}`);
    const onInvalidRequest = ({ event, reason }: InvalidRequest) =>
      console.warn(`server rejected ${event}${reason ? `: ${reason}` : ""}`);

    socket.on(SocketEvents.playerAssigned, onPlayerAssigned);
    socket.on(SocketEvents.gameEvent, onGameEvent);
    socket.on(SocketEvents.invalidMove, onInvalidMove);
    socket.on(SocketEvents.invalidRequest, onInvalidRequest);

    return () => {
      socket.off(SocketEvents.playerAssigned, onPlayerAssigned);
      socket.off(SocketEvents.gameEvent, onGameEvent);
      socket.off(SocketEvents.invalidMove, onInvalidMove);
      socket.off(SocketEvents.invalidRequest, onInvalidRequest);
    };
  }, [isOnline, dispatch]);

  return <>{children}</>;
}
