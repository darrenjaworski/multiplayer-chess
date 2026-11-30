import request from 'supertest';
import { contractMismatches, examples, restEntry } from './contract';
import { next, nextMatching, startGamesApp } from './harness';

/**
 * Runs a real game through the server and checks every message and REST
 * response it sends against contract/contract.json.
 */
describe('client/server contract (server side, over the wire)', () => {
  let harness: Awaited<ReturnType<typeof startGamesApp>>;

  beforeEach(async () => {
    harness = await startGamesApp();
  });

  afterEach(() => harness.close());

  const http = () => request(harness.app.getHttpServer());

  const expectRestConforms = (
    route: Parameters<typeof restEntry>[0],
    res: request.Response,
  ) => {
    const entry = restEntry(route);
    expect(res.status).toBe(entry.status);
    expect(contractMismatches(res.body, entry.example, entry.optional)).toEqual(
      [],
    );
  };

  it('sends only contract-shaped messages and responses during a game', async () => {
    const received: { event: string; payload: unknown }[] = [];
    const record = (socket: Awaited<ReturnType<typeof harness.connect>>) =>
      socket.onAny((event, payload) => received.push({ event, payload }));

    // REST: create a game.
    const created = await http().post('/games');
    expectRestConforms('POST /games', created);
    const gameId = created.body.gameId;

    const alice = await harness.connect();
    const bob = await harness.connect();
    record(alice);
    record(bob);

    // Seats, and the open-games listing while Alice waits.
    const aliceSeat = next(alice, 'playerAssigned');
    alice.emit('joinGame', {
      gameId,
      playerName: 'Alice',
      preferredColor: 'white',
    });
    await aliceSeat;
    expectRestConforms(
      'GET /games?status=open',
      await http().get('/games?status=open'),
    );

    const bobSeat = next(bob, 'playerAssigned');
    bob.emit('joinGame', { gameId, playerName: 'Bob' });
    await bobSeat;

    // A move, then a move out of turn.
    const moved = nextMatching(
      bob,
      'gameEvent',
      (s: any) => s.history.length > 0,
    );
    alice.emit('makeMove', { gameId, move: { from: 'e2', to: 'e4' } });
    await moved;
    const rejected = next(alice, 'invalidMove');
    alice.emit('makeMove', { gameId, move: { from: 'd2', to: 'd4' } });
    await rejected;

    // A malformed request, and a game that doesn't exist.
    const invalid = next(alice, 'invalidRequest');
    alice.emit('resign', { gameId: 'not-a-game' });
    await invalid;
    const missing = next(alice, 'gameNotFound');
    alice.emit('joinGame', {
      gameId: '11111111-1111-4111-8111-111111111111',
      playerName: 'Alice',
    });
    await missing;

    // Bob resigns; the finished game over REST.
    const finished = nextMatching(alice, 'gameEvent', (s: any) => !!s.result);
    bob.emit('resign', { gameId });
    await finished;
    expectRestConforms('GET /games/:id', await http().get(`/games/${gameId}`));

    // Every message the server sent matches its contract entry...
    const serverToClient: Record<
      string,
      { example: unknown; optional?: readonly string[] }
    > = examples.serverToClient;
    for (const { event, payload } of received) {
      const entry = serverToClient[event];
      expect({ event, known: entry !== undefined }).toEqual({
        event,
        known: true,
      });
      expect({
        event,
        mismatches: contractMismatches(payload, entry.example, entry.optional),
      }).toEqual({ event, mismatches: [] });
    }

    // ...and the game exercised every server event in the contract.
    expect([...new Set(received.map((r) => r.event))].sort()).toEqual(
      Object.keys(serverToClient).sort(),
    );
  });
});
