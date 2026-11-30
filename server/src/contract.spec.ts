import 'reflect-metadata';
import {
  CLIENT_EVENTS,
  MAX_NAME_LENGTH,
  SERVER_EVENTS,
} from '../../contract/contract';
import { examples } from '../../contract/examples';
import { Gateway } from './games/gateway';
import { parseGameRef, parseJoinGame, parseMakeMove } from './games/validation';

/**
 * The server imports its event names, limits and payload types from
 * contract/contract.ts, so those match by construction. These tests cover
 * what types can't: that every client event has a handler, and that the
 * runtime validators accept the contract's examples.
 */
describe('client/server contract (server side)', () => {
  const { clientToServer, serverToClient } = examples;

  it('has a gateway handler for every client event', () => {
    const proto = Gateway.prototype as unknown as Record<string, unknown>;
    const handled = Object.getOwnPropertyNames(proto)
      .map((name) => proto[name])
      .filter((member): member is object => typeof member === 'function')
      // Nest's @SubscribeMessage stores the event name under this key.
      .map((method) => Reflect.getMetadata('message', method) as unknown)
      .filter(Boolean);
    expect(handled.sort()).toEqual(Object.values(CLIENT_EVENTS).sort());
  });

  it('has an example for every event', () => {
    expect(Object.keys(clientToServer).sort()).toEqual(
      Object.keys(CLIENT_EVENTS).sort(),
    );
    expect(Object.keys(serverToClient).sort()).toEqual(
      Object.keys(SERVER_EVENTS).sort(),
    );
  });

  it('accepts every client example payload', () => {
    expect(parseJoinGame(clientToServer.joinGame.example)).toEqual(
      clientToServer.joinGame.example,
    );
    expect(parseMakeMove(clientToServer.makeMove.example)).toEqual(
      clientToServer.makeMove.example,
    );
    expect(parseGameRef(clientToServer.leaveGame.example)).toEqual(
      clientToServer.leaveGame.example,
    );
    expect(parseGameRef(clientToServer.resign.example)).toEqual(
      clientToServer.resign.example,
    );
  });

  it('accepts a join without its optional fields', () => {
    const { gameId, playerName } = clientToServer.joinGame.example;
    expect(parseJoinGame({ gameId, playerName })).toEqual({
      gameId,
      playerName,
    });
  });

  it('enforces the shared name limit at runtime', () => {
    const join = clientToServer.joinGame.example;
    expect(
      parseJoinGame({ ...join, playerName: 'x'.repeat(MAX_NAME_LENGTH) }),
    ).not.toBeNull();
    expect(
      parseJoinGame({ ...join, playerName: 'x'.repeat(MAX_NAME_LENGTH + 1) }),
    ).toBeNull();
  });
});
