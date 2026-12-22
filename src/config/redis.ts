import Redis, { type RedisOptions } from 'ioredis';
import { env } from './env';

const connectionOptions: RedisOptions = {
  lazyConnect: true,
  connectTimeout: 5000,
  maxRetriesPerRequest: 2,
  enableOfflineQueue: true,
  retryStrategy: (times: number) => Math.min(times * 200, 2000),
};

export const redis =
  env.REDIS_URL && env.REDIS_URL.length > 0
    ? new Redis(env.REDIS_URL, connectionOptions)
    : new Redis({
        host: env.REDIS_HOST,
        port: env.REDIS_PORT,
        password: env.REDIS_PASSWORD || undefined,
        ...connectionOptions,
      });

redis.on('error', (error) => {
  console.error(`[redis] connection error: ${error.message}`);
});

redis.on('ready', () => {
  console.log(`[redis] connected to ${env.REDIS_URL ?? `${env.REDIS_HOST}:${env.REDIS_PORT}`}`);
});

redis.on('close', () => {
  console.warn('[redis] connection closed');
});

export async function isRedisHealthy(timeoutMs = 1500): Promise<boolean> {
  if (redis.status === 'ready') {
    return true;
  }

  let timedOut = false;
  let result: boolean;
  try {
    result = await Promise.race([
      redis.ping().then(
        () => true,
        () => false,
      ),
      new Promise<boolean>((resolve) => {
        setTimeout(() => {
          timedOut = true;
          resolve(false);
        }, timeoutMs);
      }),
    ]);
  } catch {
    return false;
  }

  return !timedOut && result;
}