import { readFileSync } from 'fs';
import { join } from 'path';
import { RESULT_REASONS } from './games/game-state';
import { ClientEvents, ServerEvents } from './games/gateway';
import {
  MAX_NAME_LENGTH,
  PREFERRED_COLORS,
  PROMOTION_PIECES,
  parseGameRef,
  parseJoinGame,
  parseMakeMove,
} from './games/validation';

/** The shared contract at the repository root; see contract/README.md. */
const contract = JSON.parse(
  readFileSync(join(__dirname, '../../contract/contract.json'), 'utf8'),
);
const { clientToServer, serverToClient } = contract.socket;

describe('client/server contract (server side)', () => {
  it('handles exactly the client events in the contract', () => {
    expect(Object.values(ClientEvents).sort()).toEqual(
      Object.keys(clientToServer).sort(),
    );
  });

  it('emits exactly the server events in the contract', () => {
    expect(Object.values(ServerEvents).sort()).toEqual(
      Object.keys(serverToClient).sort(),
    );
  });

  it('enforces the shared limits and vocabularies', () => {
    const { constants } = contract;
    expect(MAX_NAME_LENGTH).toBe(constants.maxPlayerNameLength);
    expect([...PREFERRED_COLORS]).toEqual(constants.preferredColors);
    expect([...PROMOTION_PIECES]).toEqual(constants.promotionPieces);
    expect([...RESULT_REASONS]).toEqual(constants.resultReasons);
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
    const { example, optional } = clientToServer.joinGame;
    const required = Object.fromEntries(
      Object.entries(example).filter(([key]) => !optional.includes(key)),
    );
    expect(parseJoinGame(required)).toEqual(required);
  });

  it('rejects a name one character over the shared limit', () => {
    expect(
      parseJoinGame({
        ...clientToServer.joinGame.example,
        playerName: 'x'.repeat(contract.constants.maxPlayerNameLength + 1),
      }),
    ).toBeNull();
  });
});
