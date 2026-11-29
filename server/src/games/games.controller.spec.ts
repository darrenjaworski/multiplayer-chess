import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Game } from '../schemas/game.schema';
import { START_FEN } from './game-state';
import { GamesController } from './games.controller';
import { SeatsService } from './seats.service';

const ID = '11111111-1111-4111-8111-111111111111';

describe('GamesController', () => {
  let controller: GamesController;
  let seats: SeatsService;
  let gameModel: any;
  let saved: any[];

  beforeEach(async () => {
    saved = [];
    gameModel = jest.fn().mockImplementation((data) => ({
      ...data,
      save: jest.fn().mockImplementation(async function (this: any) {
        saved.push(this);
        return this;
      }),
    }));
    gameModel.find = jest.fn();
    gameModel.findOne = jest.fn();

    const module = await Test.createTestingModule({
      controllers: [GamesController],
      providers: [
        SeatsService,
        { provide: getModelToken(Game.name), useValue: gameModel },
      ],
    }).compile();

    controller = module.get(GamesController);
    seats = module.get(SeatsService);
  });

  describe('GET /games', () => {
    it('lists stored games as summaries', async () => {
      gameModel.find.mockResolvedValue([
        { gameId: 'g1', whitePlayer: 'Alice', fen: START_FEN, history: [] },
      ]);

      expect(await controller.list()).toEqual([
        { gameId: 'g1', whitePlayer: 'Alice', blackPlayer: undefined },
      ]);
    });

    it('lists only games waiting for an opponent with status=open', async () => {
      seats.take('a', { gameId: 'g1' }, 'Alice');

      expect(await controller.list('open')).toEqual([
        { gameId: 'g1', whitePlayer: 'Alice', blackPlayer: undefined },
      ]);
      expect(gameModel.find).not.toHaveBeenCalled();
    });

    it('rejects an unknown status', async () => {
      await expect(controller.list('finished')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('POST /games', () => {
    it('creates a game at the starting position with a server-chosen id', async () => {
      const created = await controller.create();

      expect(created.gameId).toMatch(/^[0-9a-f-]{36}$/);
      expect(saved).toHaveLength(1);
      expect(saved[0]).toMatchObject({
        gameId: created.gameId,
        fen: START_FEN,
        history: [],
      });
    });

    it('expires a game nobody joins after an hour', async () => {
      const now = Date.parse('2026-11-29T12:00:00Z');
      jest.spyOn(Date, 'now').mockReturnValue(now);

      await controller.create();

      expect(saved[0].expiresAt).toEqual(new Date(now + 60 * 60 * 1000));
      jest.restoreAllMocks();
    });

    it('gives each game a different id', async () => {
      const a = await controller.create();
      const b = await controller.create();
      expect(a.gameId).not.toBe(b.gameId);
    });
  });

  describe('GET /games/:id', () => {
    it('returns the game state', async () => {
      gameModel.findOne.mockResolvedValue({
        gameId: ID,
        fen: START_FEN,
        history: [],
        whitePlayer: 'Alice',
      });

      expect(await controller.get(ID)).toEqual({
        gameId: ID,
        fen: START_FEN,
        history: [],
        whitePlayer: 'Alice',
        blackPlayer: undefined,
      });
      expect(gameModel.findOne).toHaveBeenCalledWith({ gameId: ID });
    });

    it('404s for an unknown game', async () => {
      gameModel.findOne.mockResolvedValue(null);
      await expect(controller.get(ID)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('400s for an id that is not a game id, without a lookup', async () => {
      await expect(controller.get('not-a-uuid')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(gameModel.findOne).not.toHaveBeenCalled();
    });
  });
});
