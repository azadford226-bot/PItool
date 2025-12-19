import { Request, Response, NextFunction } from 'express';
import { getRedisClient } from '../database/redis';
import { createError } from './errorHandler';

const WINDOW_MS = parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'); // 15 minutes
const MAX_REQUESTS = parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100');

export async function rateLimiter(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const client = getRedisClient();
    const key = `rate_limit:${req.ip}`;
    const current = await client.incr(key);

    if (current === 1) {
      await client.expire(key, Math.floor(WINDOW_MS / 1000));
    }

    res.setHeader('X-RateLimit-Limit', MAX_REQUESTS);
    res.setHeader('X-RateLimit-Remaining', Math.max(0, MAX_REQUESTS - current));

    if (current > MAX_REQUESTS) {
      return next(createError('Too many requests', 429, 'RATE_LIMIT_EXCEEDED'));
    }

    next();
  } catch (error) {
    // If Redis fails, allow request (fail open)
    next();
  }
}

