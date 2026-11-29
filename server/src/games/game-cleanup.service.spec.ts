import { getModelToken } from '@nestjs/mongoose';
import mongoose from 'mongoose';
import { Test } from '@nestjs/testing';
import { Game } from '../schemas/game.schema';
import { GameCleanupService } from './game-cleanup.service';

const NOW = Date.parse('2026-11-29T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const WEEK = 7 * 24 * HOUR;

describe('GameCleanupService', () => {
  let service: GameCleanupService;
  let gameModel: { updateMany: jest.Mock };

  beforeEach(async () => {
    jest.spyOn(Date, 'now').mockReturnValue(NOW);
    gameModel = {
      updateMany: jest.fn().mockResolvedValue({ modifiedCount: 0 }),
    };
    const module = await Test.createTestingModule({
      providers: [
        GameCleanupService,
        { provide: getModelToken(Game.name), useValue: gameModel },
      ],
    }).compile();
    service = module.get(GameCleanupService);
  });

  afterEach(() => jest.restoreAllMocks());

  it('gives games that predate expiry dates one, so MongoDB can remove them', async () => {
    await service.onApplicationBootstrap();

    // Nobody ever sat down: an hour from now.
    expect(gameModel.updateMany).toHaveBeenCalledWith(
      {
        expiresAt: mongoose.trusted({ $exists: false }),
        whitePlayer: mongoose.trusted({ $exists: false }),
        blackPlayer: mongoose.trusted({ $exists: false }),
      },
      { $set: { expiresAt: new Date(NOW + HOUR) } },
    );
    // Everything else without an expiry: a week from now.
    expect(gameModel.updateMany).toHaveBeenCalledWith(
      { expiresAt: mongoose.trusted({ $exists: false }) },
      { $set: { expiresAt: new Date(NOW + WEEK) } },
    );
  });

  it('keeps its query operators when sanitizeFilter is on (main.ts)', async () => {
    await service.onApplicationBootstrap();

    for (const [filter] of gameModel.updateMany.mock.calls) {
      const sanitized = mongoose.sanitizeFilter(structuredClone(filter));
      // Untrusted operators get wrapped in $eq, turning them into literals.
      expect(JSON.stringify(mongoose.sanitizeFilter(filter))).not.toContain(
        '$eq',
      );
      expect(JSON.stringify(sanitized)).toContain('$eq'); // sanity check
    }
  });

  it('backfills unclaimed games first, so they keep the shorter expiry', async () => {
    await service.onApplicationBootstrap();

    const [first, second] = gameModel.updateMany.mock.calls;
    expect(first[0]).toHaveProperty('whitePlayer');
    expect(second[0]).not.toHaveProperty('whitePlayer');
  });

  it('does not stop the server from starting if the backfill fails', async () => {
    gameModel.updateMany.mockRejectedValue(new Error('database down'));
    await expect(service.onApplicationBootstrap()).resolves.toBeUndefined();
  });
});
