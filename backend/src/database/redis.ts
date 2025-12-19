import { createClient, RedisClientType } from 'redis';
import { createLogger } from '../utils/logger';

const logger = createLogger('Redis');

let redisClient: RedisClientType | null = null;

export async function initializeRedis() {
  const url = process.env.REDIS_URL || 'redis://localhost:6379';
  
  redisClient = createClient({ url }) as RedisClientType;

  redisClient.on('error', (err) => {
    logger.error('Redis client error', err);
  });

  redisClient.on('connect', () => {
    logger.info('Redis client connecting...');
  });

  redisClient.on('ready', () => {
    logger.info('Redis client ready');
  });

  await redisClient.connect();
}

export function getRedisClient(): RedisClientType {
  if (!redisClient) {
    throw new Error('Redis client not initialized');
  }
  return redisClient;
}

export async function closeRedis() {
  if (redisClient) {
    await redisClient.quit();
    redisClient = null;
    logger.info('Redis client closed');
  }
}

