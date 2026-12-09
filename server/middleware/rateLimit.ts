import type { NextFunction, Request, Response } from 'express';
import { AppError } from '@server/utils/AppError';

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const requests = new Map<string, RateLimitEntry>();

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of requests) {
    if (entry.resetAt <= now) requests.delete(key);
  }
}, 60_000);
cleanupTimer.unref();

export function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const now = Date.now();
    const key = `${req.ip ?? req.socket.remoteAddress ?? 'unknown'}:${req.baseUrl}${req.path}`;
    let entry = requests.get(key);

    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      requests.set(key, entry);
    }

    entry.count += 1;
    if (entry.count > maxRequests) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      next(new AppError(`Too many requests. Try again in ${retryAfter} seconds.`, 429));
      return;
    }

    next();
  };
}
