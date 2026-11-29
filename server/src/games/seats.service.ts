import { Injectable } from '@nestjs/common';
import { GameSummary, toSummary } from './game-state';

export type { GameSummary } from './game-state';

export type Color = 'w' | 'b';
export type PreferredColor = 'white' | 'black';

/** The seat a connected socket occupies. `color: null` means spectator. */
export interface SeatAssignment {
  gameId: string;
  color: Color | null;
}

const seatField = (color: Color) =>
  color === 'w' ? 'whitePlayer' : 'blackPlayer';

/**
 * Tracks which connected socket holds which seat. Kept in memory: seats are
 * re-established on reconnect by matching the player name stored on the game.
 */
@Injectable()
export class SeatsService {
  private seats = new Map<string, SeatAssignment>();
  /** Latest seat names for each game that has a connected socket. */
  private games = new Map<string, GameSummary>();

  /**
   * Seats a socket in `game`, writing the player's name onto it when they take
   * an empty seat. A name that already holds a seat gets it back, unless a
   * connected socket is sitting in it. Returns null for spectators.
   */
  take(
    socketId: string,
    game: GameSummary,
    playerName: string,
    preferredColor?: PreferredColor,
  ): Color | null {
    const color = this.pickSeat(socketId, game, playerName, preferredColor);
    this.seats.set(socketId, { gameId: game.gameId, color });
    this.games.set(game.gameId, toSummary(game));
    return color;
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

  private pickSeat(
    socketId: string,
    game: GameSummary,
    playerName: string,
    preferredColor?: PreferredColor,
  ): Color | null {
    const reclaimable = (['w', 'b'] as Color[]).find(
      (color) =>
        game[seatField(color)] === playerName &&
        !this.isOccupied(game.gameId, color, socketId),
    );
    if (reclaimable) return reclaimable;

    const order: Color[] = preferredColor === 'black' ? ['b', 'w'] : ['w', 'b'];
    const open = order.find((color) => !game[seatField(color)]);
    if (!open) return null;

    game[seatField(open)] = playerName;
    return open;
  }

  private isOccupied(gameId: string, color: Color, exceptSocketId?: string) {
    for (const [socketId, seat] of this.seats) {
      if (
        socketId !== exceptSocketId &&
        seat.gameId === gameId &&
        seat.color === color
      ) {
        return true;
      }
    }
    return false;
  }
}
