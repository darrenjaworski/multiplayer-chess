import { io, Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "../../api/contract";

/** Typed with the contract's event maps, so every emit and listener is checked. */
export const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(
  import.meta.env.VITE_WEBSOCKETS_URL,
);
