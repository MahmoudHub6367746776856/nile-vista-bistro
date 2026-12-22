import type { Prisma } from '@prisma/client';
import type { Job } from 'bullmq';
import { prisma } from '../config/prisma';
import type { NotificationJobName } from './notificationQueue';
import { emailService, type BookingSnapshot } from '../services/emailService';
import { smsService } from '../services/smsService';
import { processExpiredDeposits } from '../services/depositExpiryService';

type ReservationForNotifications = Prisma.ReservationGetPayload<{
  include: { user: true; table: { include: { zone: true } } };
}>;

function toSnapshot(reservation: ReservationForNotifications): BookingSnapshot {
  return {
    reservationId: reservation.id,
    guestName: reservation.user.fullName,
    guestEmail: reservation.user.email,
    partySize: reservation.partySize,
    start: reservation.reservationTime,
    durationMinutes: reservation.durationMinutes,
    zoneName: reservation.table.zone.name,
    zoneIsVip: reservation.table.zone.isVip,
    tableNumber: reservation.table.tableNumber,
    specialRequests: reservation.specialRequests,
    depositRequired: reservation.depositRequired,
    depositAmount: reservation.depositRequired ? reservation.depositAmount.toFixed(2) : null,
    depositPaid: reservation.depositPaid,
  };
}

async function loadReservation(reservationId: string): Promise<ReservationForNotifications> {
  const reservation = await prisma.reservation.findUnique({
    where: { id: reservationId },
    include: { user: true, table: { include: { zone: true } } },
  });

  if (!reservation) {
    throw new Error(`Reservation ${reservationId} no longer exists`);
  }

  return reservation;
}

export async function processNotificationJob(
  job: Job<{ reservationId?: string }, unknown, NotificationJobName>,
): Promise<void> {
  switch (job.name) {
    case 'CHECK_EXPIRED_DEPOSITS':
      await processExpiredDeposits();
      return;

    case 'SEND_CONFIRMATION_EMAIL':
    case 'SEND_SMS_REMINDER':
    case 'SEND_CANCELLATION_EMAIL': {
      const reservationId = job.data.reservationId;
      if (!reservationId) {
        throw new Error(`Job ${job.name} is missing reservationId`);
      }
      const reservation = await loadReservation(reservationId);
      const snapshot = toSnapshot(reservation);

      if (job.name === 'SEND_CONFIRMATION_EMAIL') {
        await emailService.sendConfirmation(snapshot);
        return;
      }

      if (job.name === 'SEND_CANCELLATION_EMAIL') {
        await emailService.sendCancellation(snapshot);
        return;
      }

      if (!reservation.user.phone) {
        return;
      }
      await smsService.send({
        to: reservation.user.phone,
        reservationId,
        body: `Nile Vista Bistro: reservation for ${snapshot.partySize} guest(s) confirmed at ${snapshot.zoneName} Table ${snapshot.tableNumber}. Reply HELP for help.`,
      });
      return;
    }

    default:
      throw new Error(`Unknown notification job type: ${String(job.name)}`);
  }
}