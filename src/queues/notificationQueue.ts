import { Queue } from 'bullmq';
import { createBullConnection } from './connection';

export const NOTIFICATION_QUEUE_NAME = 'reservation-notifications';

export type NotificationJobName =
  | 'SEND_CONFIRMATION_EMAIL'
  | 'SEND_CANCELLATION_EMAIL'
  | 'SEND_SMS_REMINDER'
  | 'CHECK_EXPIRED_DEPOSITS';

export const notificationQueue = new Queue<{ reservationId?: string }, unknown, NotificationJobName>(
  NOTIFICATION_QUEUE_NAME,
  {
    connection: createBullConnection(),
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: { count: 200 },
      removeOnFail: { count: 1000 },
    },
  },
);

/**
 * Best-effort enqueue: notification dispatch must never fail or slow down the
 * request that triggered it. Failures are logged and BullMQ will simply retry
 * on the next attempt when the queue becomes available.
 */
export async function enqueueNotificationJob(name: NotificationJobName, data: { reservationId: string }): Promise<void> {
  try {
    await notificationQueue.add(name, data);
  } catch (error) {
    console.warn(
      `[notifications] failed to enqueue ${name} for reservation ${data.reservationId}:`,
      error instanceof Error ? error.message : error,
    );
  }
}

export async function closeNotificationQueue(): Promise<void> {
  try {
    await notificationQueue.close();
  } catch (error) {
    console.warn('[notifications] error closing queue:', error instanceof Error ? error.message : error);
  }
}