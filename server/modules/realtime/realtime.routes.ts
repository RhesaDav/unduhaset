import { Router } from 'express';
import { authenticate } from '@server/middleware/auth';
import { registerClient } from '@server/lib/realtime';

const router = Router();

const HEARTBEAT_MS = 25_000;

/**
 * Server-Sent Events stream. The browser's EventSource reconnects on its own,
 * and every event is only a signal: the client refetches the real data over
 * REST. That keeps missed events harmless.
 */
router.get('/stream', authenticate, (req, res) => {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  // Tell nginx not to buffer the stream. Also required for compression proxies.
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const isAdmin = req.user!.permissions.includes('chat:manage');
  const unregister = registerClient(req.user!.id, isAdmin, res);

  res.write(`event: connected\ndata: ${JSON.stringify({ userId: req.user!.id })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
    }
  }, HEARTBEAT_MS);

  const cleanup = () => {
    clearInterval(heartbeat);
    unregister();
    res.end();
  };

  req.on('close', cleanup);
  req.on('error', cleanup);
});

export default router;
