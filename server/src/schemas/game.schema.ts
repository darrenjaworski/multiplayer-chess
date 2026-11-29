import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Move } from 'chess.js';
import { HydratedDocument } from 'mongoose';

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
}

export const GameSchema = SchemaFactory.createForClass(Game);
