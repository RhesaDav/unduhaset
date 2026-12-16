import { createApp } from '@server/app';
import { env } from '@server/config/env';
import { prisma } from '@server/lib/prisma';
import { closeAllClients } from '@server/lib/realtime';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`${env.APP_NAME} API running on http://localhost:${env.PORT}${env.API_PREFIX}`);
});

// Leave headroom under PM2's kill_timeout (8s) so the process always exits on
// its own instead of being SIGKILLed mid-shutdown.
const FORCE_EXIT_MS = 7000;
let shuttingDown = false;

async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}. Shutting down gracefully...`);

  const forceExit = setTimeout(() => {
    console.error('Graceful shutdown timed out; forcing exit.');
    process.exit(1);
  }, FORCE_EXIT_MS);
  forceExit.unref();

  // SSE connections never end by themselves, so server.close() would wait for
  // them forever. End them first, then drop idle keep-alive sockets.
  closeAllClients();
  if (typeof server.closeIdleConnections === 'function') {
    server.closeIdleConnections();
  }

  server.close(async () => {
    clearTimeout(forceExit);
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
