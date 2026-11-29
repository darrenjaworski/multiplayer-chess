import { NestFactory } from '@nestjs/core';
import mongoose from 'mongoose';
import { AppModule } from './app.module';

// Defence in depth: strip query operators ($ne, $gt, ...) from filters built
// from user input. Socket and REST input is also validated before any query.
mongoose.set('sanitizeFilter', true);

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  await app.listen(8000);
}
bootstrap();
