import Redis, { type RedisOptions } from 'ioredis';
import { env } from '../config/env';

/**
 * BullMQ requires dedicated connections (maxRetriesPerRequest must be null for
 * its blocking commands). We build them from the same environment values the
 * rest of the application uses rather than sharing the app-level ioredis
 * instance, which keeps worker and queue traffic isolated from HTTP flows.
 */
export function createBullConnection(): Redis {
  const options: RedisOptions = {
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
    connectTimeout: 5000,
    retryStrategy: (times: number) => Math.min(times * 200, 2000),
  };

  return env.REDIS_URL && env.REDIS_URL.length > 0
    ? new Redis(env.REDIS_URL, options)
    : new Redis({
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        password: env.REDIS_PASSWORD || undefined,
        ...options,
      });
}