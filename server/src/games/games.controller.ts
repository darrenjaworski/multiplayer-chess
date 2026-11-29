import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { randomUUID } from 'crypto';
import { Model } from 'mongoose';
import { Game, GameDocument } from '../schemas/game.schema';
import {
  GameState,
  GameSummary,
  START_FEN,
  toState,
  toSummary,
} from './game-state';
import { unclaimedGameExpiry } from './game-lifetime';
import { SeatsService } from './seats.service';
import { isGameId } from './validation';

@Controller('games')
export class GamesController {
  constructor(
    @InjectModel(Game.name) private gameModel: Model<GameDocument>,
    private seats: SeatsService,
  ) {}

  /** GET /games, or GET /games?status=open for games waiting for an opponent. */
  @Get()
  async list(@Query('status') status?: string): Promise<GameSummary[]> {
    if (status === undefined) {
      const games = await this.gameModel.find();
      return games.map(toSummary);
    }
    if (status === 'open') return this.seats.openGames();
    throw new BadRequestException(`unknown status "${status}"`);
  }

  /** POST /games creates an empty game. Players take seats over the socket. */
  @Post()
  async create(): Promise<GameSummary> {
    const game = new this.gameModel({
      gameId: randomUUID(),
      fen: START_FEN,
      history: [],
      expiresAt: unclaimedGameExpiry(),
    });
    await game.save();
    return toSummary(game);
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<GameState> {
    if (!isGameId(id)) throw new BadRequestException('invalid game id');
    const game = await this.gameModel.findOne({ gameId: id });
    if (!game) throw new NotFoundException(`game ${id} not found`);
    return toState(game);
  }
}
