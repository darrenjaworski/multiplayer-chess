import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Move } from 'chess.js';
import { HydratedDocument } from 'mongoose';
import type { GameResult } from '../games/game-state';

export type GameDocument = HydratedDocument<Game>;

@Schema()
export class Game {
  @Prop({ required: true })
  gameId: string;

  @Prop({ required: true })
  fen: string;

  @Prop({ required: true })
  history: Move[];

  @Prop({ required: false })
  whitePlayer?: string;

  @Prop({ required: false })
  blackPlayer?: string;

  /** SHA-256 of the white seat's token; never sent to clients. */
  @Prop({ required: false })
  whiteSeatToken?: string;

  /** SHA-256 of the black seat's token; never sent to clients. */
  @Prop({ required: false })
  blackSeatToken?: string;

  /** Set once the game is over; no moves or resignations after that. */
  @Prop({ type: Object, required: false })
  result?: GameResult;

  /** When MongoDB deletes this game; see games/game-lifetime.ts. */
  @Prop({ type: Date, required: false })
  expiresAt?: Date;
}

export const GameSchema = SchemaFactory.createForClass(Game);

// TTL index: MongoDB removes each game once its expiresAt has passed.
GameSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
