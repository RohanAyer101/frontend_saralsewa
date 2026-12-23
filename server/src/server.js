import app from './app.js';
import { env } from './config/env.js';
import prisma from './config/prisma.js';
import { ensureStorageDirs } from './config/paths.js';

async function start() {
  ensureStorageDirs();
  await prisma.$queryRaw`SELECT 1`;
  const server = app.listen(env.PORT, () => {
    console.log(`Saral Sewa API listening on http://localhost:${env.PORT}`);
    console.log(`Swagger docs: http://localhost:${env.PORT}/api-docs`);
  });

  const shutdown = async (signal) => {
    console.log(`\n${signal} received. Shutting down...`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
