import { createApp } from '@server/app';
import { env } from '@server/config/env';
import { prisma } from '@server/lib/prisma';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`${env.APP_NAME} API running on http://localhost:${env.PORT}${env.API_PREFIX}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
