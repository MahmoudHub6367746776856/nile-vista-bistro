import { readFileSync, unlinkSync } from 'node:fs';
import Redis from 'ioredis';
import { env } from './src/config/env';
import { redis } from './src/config/redis';
import { prisma } from './src/config/prisma';
import { tableSlotKey } from './src/services/lockService';
import { processExpiredDeposits } from './src/services/depositExpiryService';

async function main(): Promise<void> {
  const input = JSON.parse(readFileSync('tmp-m3-expiry.json', 'utf8')) as {
    reservationId: string;
    tableId: string;
    reservationTimeIso: string;
  };

  const redisClient = new Redis({
    host: env.REDIS_HOST,
    port: env.REDIS_PORT,
    password: env.REDIS_PASSWORD || undefined,
  });
  const pong = await redisClient.ping();
  console.log(`redis ping ${String(pong)}`);

  const lockKey = tableSlotKey(input.tableId, new Date(input.reservationTimeIso));
  await redisClient.del(lockKey);
  console.log(`deleted lock ${lockKey}`);
  await redisClient.disconnect();

  const cancelled = await processExpiredDeposits();
  console.log(cancelled > 0 ? `cancelled ${cancelled} expired deposit reservation(s)` : 'no expired deposit reservations found');

  unlinkSync('tmp-m3-expiry.json');

  redis.disconnect();
  try { await prisma.$disconnect(); } catch { /* noop */ }
  setTimeout(() => process.exit(0), 50);
}

main().catch(async (error) => {
  console.error('expiry sweep failed:', error);
  redis.disconnect();
  try { await prisma.$disconnect(); } catch { /* noop */ }
  setTimeout(() => process.exit(1), 50);
});