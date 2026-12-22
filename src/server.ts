import { app } from './app';
import { env } from './config/env';
import { prisma } from './config/prisma';
import { redis } from './config/redis';
import {
  closeNotificationQueue,
  notificationQueue,
  type NotificationJobName,
} from './queues/notificationQueue';
import { startNotificationWorker } from './queues/notificationWorker';
import type { Worker } from 'bullmq';

type NotificationWorker = Worker<{ reservationId?: string }, unknown, NotificationJobName>;

async function bootstrap(): Promise<void> {
  let notificationWorker: NotificationWorker | null = null;

  try {
    await prisma.$connect();
    console.log('Connected to PostgreSQL');

    await redis.connect().catch((error) => {
      console.warn('[redis] could not connect on startup, reservation endpoints will degrade gracefully:', error.message);
    });

    try {
      notificationWorker = startNotificationWorker();
    } catch (error) {
      console.warn('[notifications] worker could not start; notifications will not be processed:', error instanceof Error ? error.message : error);
    }

    try {
      await notificationQueue.upsertJobScheduler(
        'deposit-expiry-scheduler' as NotificationJobName,
        { every: 120_000 },
        {
          name: 'CHECK_EXPIRED_DEPOSITS',
          data: {},
          opts: {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: { count: 100 },
            removeOnFail: { count: 1000 },
          },
        },
      );
    } catch (error) {
      console.warn('[notifications] deposit-expiry scheduler could not be registered:', error instanceof Error ? error.message : error);
    }

    const server = app.listen(env.PORT, () => {
      console.log(`Nile Vista Bistro API listening on port ${env.PORT} (${env.NODE_ENV})`);
    });

    const shutdown = async (signal: string) => {
      console.log(`Received ${signal}, shutting down gracefully...`);
      server.close(async () => {
        if (notificationWorker) {
          try {
            await notificationWorker.close();
          } catch (error) {
            console.warn('[notifications] error closing worker:', error instanceof Error ? error.message : error);
          }
        }
        await closeNotificationQueue();
        await prisma.$disconnect();
        await redis.disconnect();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start the server', error);
    await closeNotificationQueue();
    await prisma.$disconnect();
    await redis.disconnect();
    process.exit(1);
  }
}

void bootstrap();