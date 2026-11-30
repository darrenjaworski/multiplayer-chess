import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { GameSummary, toSummary } from './game-state';
import type { PreferredColor } from '../../../contract/contract';

export type { GameSummary } from './game-state';
export type { PreferredColor } from '../../../contract/contract';

export type Color = 'w' | 'b';

/** A game's seats as stored: names plus a hash of each seat's token. */
export interface SeatedGame extends GameSummary {
  whiteSeatToken?: string;
  blackSeatToken?: string;
}

/** The seat a connected socket occupies. `color: null` means spectator. */
export interface SeatAssignment {
  gameId: string;
  color: Color | null;
}

/** Result of taking a seat. `seatToken` is only present for a newly taken seat. */
export interface TakenSeat {
  color: Color | null;
  seatToken?: string;
}

const nameField = (color: Color) =>
  color === 'w' ? 'whitePlayer' : 'blackPlayer';
const tokenField = (color: Color) =>
  color === 'w' ? 'whiteSeatToken' : 'blackSeatToken';

const hashToken = (token: string) =>
  createHash('sha256').update(token).digest('hex');

const sameHash = (a: string, b: string) =>
  a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/**
 * Seats players and tracks which connected socket holds which seat.
 *
 * Taking an empty seat issues a random token; the game stores only its hash.
 * Presenting the token later (after a reload, reconnect or server restart)
 * returns the seat. A name alone never does, so nobody can take over a
 * disconnected player's seat by typing their name.
 */
@Injectable()
export class SeatsService {
  private seats = new Map<string, SeatAssignment>();
  /** Latest seat names for each game that has a connected socket. */
  private games = new Map<string, GameSummary>();

  /**
   * Seats a socket in `game`, writing the name and token hash onto the game
   * when an empty seat is taken. Returns `{ color: null }` for spectators.
   */
  take(
    socketId: string,
    game: SeatedGame,
    playerName: string,
    preferredColor?: PreferredColor,
    seatToken?: string,
  ): TakenSeat {
    const taken =
      this.reclaim(game, seatToken) ??
      this.claimOpenSeat(game, playerName, preferredColor);
    this.seats.set(socketId, { gameId: game.gameId, color: taken.color });
    this.games.set(game.gameId, toSummary(game));
    return taken;
  }

  seatOf(socketId: string): SeatAssignment | undefined {
    return this.seats.get(socketId);
  }

  /** Frees a socket's seat and returns the seat it held, if any. */
  release(socketId: string): SeatAssignment | undefined {
    const seat = this.seats.get(socketId);
    if (!seat) return undefined;
    this.seats.delete(socketId);

    const stillConnected = [...this.seats.values()].some(
      (other) => other.gameId === seat.gameId,
    );
    if (!stillConnected) this.games.delete(seat.gameId);
    return seat;
  }

  /** Games with exactly one seat filled, by a player who is still connected. */
  openGames(): GameSummary[] {
    return [...this.games.values()].filter((game) => {
      const seated: Color | null =
        game.whitePlayer && !game.blackPlayer
          ? 'w'
          : !game.whitePlayer && game.blackPlayer
            ? 'b'
            : null;
      return seated !== null && this.isOccupied(game.gameId, seated);
    });
  }

  private reclaim(game: SeatedGame, seatToken?: string): TakenSeat | null {
    if (!seatToken) return null;
    const hash = hashToken(seatToken);
    const color = (['w', 'b'] as Color[]).find((c) => {
      const stored = game[tokenField(c)];
      return stored !== undefined && sameHash(stored, hash);
    });
    return color ? { color } : null;
  }

  private claimOpenSeat(
    game: SeatedGame,
    playerName: string,
    preferredColor?: PreferredColor,
  ): TakenSeat {
    const order: Color[] = preferredColor === 'black' ? ['b', 'w'] : ['w', 'b'];
    const color = order.find((c) => !game[nameField(c)]);
    if (!color) return { color: null };

    const seatToken = randomBytes(32).toString('base64url');
    game[nameField(color)] = playerName;
    game[tokenField(color)] = hashToken(seatToken);
    return { color, seatToken };
  }

  private isOccupied(gameId: string, color: Color) {
    for (const seat of this.seats.values()) {
      if (seat.gameId === gameId && seat.color === color) return true;
    }
    return false;
  }
}
