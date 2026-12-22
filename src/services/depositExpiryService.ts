import { ReservationStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { enqueueNotificationJob } from '../queues/notificationQueue';
import { lockService, tableSlotKey } from './lockService';

/**
 * Sweeps reservations stuck in PENDING_PAYMENT whose Redis hold lock has
 * already expired (10-minute deposit window). When the lock is gone the table
 * has been freed for other guests, so the reservation must shift to CANCELLED
 * and the guest is notified by the background worker.
 *
 * Runs on an interval via the BullMQ repeatable job CHECK_EXPIRED_DEPOSITS.
 */
export async function processExpiredDeposits(): Promise<number> {
  const pending = await prisma.reservation.findMany({
    where: { status: ReservationStatus.PENDING_PAYMENT },
    select: { id: true, tableId: true, reservationTime: true },
  });

  if (pending.length === 0) {
    return 0;
  }

  let cancelled = 0;
  for (const reservation of pending) {
    const key = tableSlotKey(reservation.tableId, reservation.reservationTime);

    let activeLocks: Set<string>;
    try {
      activeLocks = await lockService.findActiveLocks([key]);
    } catch {
      // Redis is unreachable; we cannot safely decide the lock expired.
      continue;
    }

    if (activeLocks.size > 0) {
      continue; // still inside the deposit window
    }

    const result = await prisma.reservation.updateMany({
      where: { id: reservation.id, status: ReservationStatus.PENDING_PAYMENT },
      data: { status: ReservationStatus.CANCELLED },
    });

    if (result.count === 1) {
      cancelled += 1;
      await enqueueNotificationJob('SEND_CANCELLATION_EMAIL', { reservationId: reservation.id });
    }
  }

  if (cancelled > 0) {
    console.log(`[deposit-expiry] marked ${cancelled} unpaid deposit reservation(s) as CANCELLED`);
  }

  return cancelled;
}