import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, trusted } from 'mongoose';
import { Game, GameDocument } from '../schemas/game.schema';
import { activeGameExpiry, unclaimedGameExpiry } from './game-lifetime';

/**
 * Gives games saved before expiry dates existed an `expiresAt`, so the TTL
 * index can remove them too. Idempotent: it only touches games without one.
 */
@Injectable()
export class GameCleanupService implements OnApplicationBootstrap {
  private logger = new Logger('GameCleanup');

  constructor(@InjectModel(Game.name) private gameModel: Model<GameDocument>) {}

  async onApplicationBootstrap() {
    try {
      // main.ts turns on sanitizeFilter, which neutralises query operators;
      // trusted() marks these server-written ones as intentional.
      const missing = () => trusted({ $exists: false });

      // Unclaimed games first, so they keep the shorter expiry.
      const unclaimed = await this.gameModel.updateMany(
        {
          expiresAt: missing(),
          whitePlayer: missing(),
          blackPlayer: missing(),
        },
        { $set: { expiresAt: unclaimedGameExpiry() } },
      );
      const rest = await this.gameModel.updateMany(
        { expiresAt: missing() },
        { $set: { expiresAt: activeGameExpiry() } },
      );
      const total = unclaimed.modifiedCount + rest.modifiedCount;
      if (total > 0) {
        this.logger.log(`Scheduled ${total} older games for expiry`);
      }
    } catch (error) {
      // Not fatal: the next start retries, and new games already expire.
      this.logger.error(`Backfilling game expiry failed: ${error}`);
    }
  }
}
