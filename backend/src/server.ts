import { env } from './config/env';
import { createApp } from './app';
import { logger } from './lib/logger';
import { prisma } from './lib/prisma';
import { closePdfBrowser } from './lib/pdf';

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info(`API http://localhost:${env.PORT}/api/v1 — dokümantasyon: /api/v1/docs`);
});

async function shutdown(signal: string) {
  logger.info(`${signal} alındı, kapanıyor...`);
  server.close(async () => {
    await Promise.allSettled([prisma.$disconnect(), closePdfBrowser()]);
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
