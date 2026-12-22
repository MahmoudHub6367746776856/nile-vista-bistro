import { Worker } from 'bullmq';
import { createBullConnection } from './connection';
import { NOTIFICATION_QUEUE_NAME, type NotificationJobName } from './notificationQueue';
import { processNotificationJob } from './notificationJobs';

/**
 * Background worker for reservation notifications. Concurrency 5, with each
 * job retried up to 3 times using exponential backoff (configured as BullMQ
 * default job options on the queue definition).
 */
function logTime(): string {
  return new Date().toISOString();
}

export function startNotificationWorker(): Worker<{ reservationId?: string }, unknown, NotificationJobName> {
  const worker = new Worker<{ reservationId?: string }, unknown, NotificationJobName>(
    NOTIFICATION_QUEUE_NAME,
    async (job) => {
      try {
        return await processNotificationJob(job);
      } catch (error) {
        console.error(
          `[worker] [${logTime()}] attempt ${job.attemptsMade + 1} failed ${job.name} (reservation=${job.data?.reservationId ?? 'n/a'}):`,
          error instanceof Error ? `${error.name}: ${error.message}` : error,
        );
        throw error;
      }
    },
    {
      connection: createBullConnection(),
      concurrency: 5,
    },
  );

  worker.on('completed', (job) => {
    console.log(`[worker] [${logTime()}] completed ${job.name} (reservation=${job.data?.reservationId ?? 'n/a'}, attempts=${job.attemptsMade})`);
  });

  worker.on('failed', (job, error) => {
    console.error(
      `[worker] [${logTime()}] failed ${job?.name} (reservation=${job?.data?.reservationId ?? 'n/a'}, attempts=${job?.attemptsMade ?? 0}):`,
      error instanceof Error ? error.message : error,
    );
  });

  worker.on('error', (error) => {
    console.error('[worker] queue error:', error instanceof Error ? error.message : error);
  });

  worker.on('ready', () => {
    console.log(`[worker] listening on queue "${NOTIFICATION_QUEUE_NAME}"`);
  });

  return worker;
}