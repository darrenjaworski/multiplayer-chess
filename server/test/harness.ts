import { INestApplication } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { AddressInfo } from 'net';
import { io, Socket } from 'socket.io-client';
import { GamesController } from '../src/games/games.controller';
import { Gateway } from '../src/games/gateway';
import { SeatsService } from '../src/games/seats.service';
import { Game } from '../src/schemas/game.schema';

/** In-memory stand-in for the Mongoose model: just enough for the games API. */
function inMemoryGameModel() {
  const docs = new Map<string, any>();
  function GameModel(this: any, data: Record<string, unknown>) {
    Object.assign(this, data);
    this.save = async () => {
      docs.set(this.gameId, this);
      return this;
    };
  }
  GameModel.find = async () => [...docs.values()];
  GameModel.findOne = async ({ gameId }: { gameId: string }) =>
    docs.get(gameId) ?? null;
  return GameModel;
}

/**
 * Boots the real games controller, gateway and seat tracking on a random
 * port, with MongoDB replaced by an in-memory model.
 */
export async function startGamesApp() {
  const moduleRef = await Test.createTestingModule({
    controllers: [GamesController],
    providers: [
      Gateway,
      SeatsService,
      { provide: getModelToken(Game.name), useValue: inMemoryGameModel() },
    ],
  }).compile();

  const app: INestApplication = moduleRef.createNestApplication();
  app.enableCors();
  await app.listen(0);
  const { port } = app.getHttpServer().address() as AddressInfo;
  const url = `http://localhost:${port}`;
  const sockets: Socket[] = [];

  return {
    app,
    url,
    async connect() {
      const socket = io(url, { transports: ['websocket'], forceNew: true });
      sockets.push(socket);
      await next(socket, 'connect');
      return socket;
    },
    async close() {
      sockets.splice(0).forEach((socket) => socket.close());
      await app.close();
    },
  };
}

/** Resolves with the next payload of `event` on `socket`. */
export const next = <T = any>(socket: Socket, event: string) =>
  new Promise<T>((resolve) => socket.once(event, resolve));

/**
 * Resolves with the first payload of `event` that satisfies `matches`.
 * Joining also broadcasts gameEvent to the room, so tests wait for the
 * state they expect rather than for whichever event arrives next.
 */
export const nextMatching = <T = any>(
  socket: Socket,
  event: string,
  matches: (payload: T) => boolean,
) =>
  new Promise<T>((resolve) => {
    const listener = (payload: T) => {
      if (!matches(payload)) return;
      socket.off(event, listener);
      resolve(payload);
    };
    socket.on(event, listener);
  });
