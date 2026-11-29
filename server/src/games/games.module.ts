import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Game, GameSchema } from '../schemas/game.schema';
import { GamesController } from './games.controller';
import { Gateway } from './gateway';
import { SeatsService } from './seats.service';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: Game.name, schema: GameSchema }]),
  ],
  controllers: [GamesController],
  providers: [Gateway, SeatsService],
})
export class GamesModule {}
