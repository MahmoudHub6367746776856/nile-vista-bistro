import type Stripe from 'stripe';
import { PaymentStatus, ReservationStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { stripe, verifyStripeEventSignature } from '../config/stripe';
import { enqueueNotificationJob } from '../queues/notificationQueue';
import { AppError } from '../utils/AppError';
import { lockService, tableSlotKey } from './lockService';

const RESERVATION_ID_PATTERN = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/;

function centsOf(amountUsd: number): number {
  return Math.round(amountUsd * 100);
}

async function markCheckoutPaid(reservationId: string, sessionId: string, paymentIntentId: string | null): Promise<void> {
  await prisma.payment.updateMany({
    where: { stripeSessionId: sessionId, status: PaymentStatus.PENDING },
    data: {
      status: PaymentStatus.PAID,
      stripePaymentIntentId: paymentIntentId,
      paidAt: new Date(),
    },
  });

  // The reservation transition is the idempotency key: only the event that
  // actually moves PENDING_PAYMENT -> CONFIRMED triggers lock purge and
  // notification jobs. Duplicate webhooks (payment already PAID, reservation
  // already CONFIRMED) and late events after the deposit window expired
  // (reservation already CANCELLED) therefore have zero side effects.
  const confirmed = await prisma.reservation.updateMany({
    where: { id: reservationId, status: ReservationStatus.PENDING_PAYMENT },
    data: { status: ReservationStatus.CONFIRMED, depositPaid: true },
  });

  if (confirmed.count === 1) {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { tableId: true, reservationTime: true },
    });

    if (reservation) {
      await lockService.purgeLock(tableSlotKey(reservation.tableId, reservation.reservationTime)).catch(() => undefined);
    }

    await enqueueNotificationJob('SEND_CONFIRMATION_EMAIL', { reservationId });
    await enqueueNotificationJob('SEND_SMS_REMINDER', { reservationId });
  }
}

async function markPaymentFailed(input: {
  reservationId: string;
  paymentIntentId: string;
  sessionId?: string;
}): Promise<void> {
  const { reservationId, paymentIntentId, sessionId } = input;

  const result = await prisma.payment.updateMany({
    where: {
      status: PaymentStatus.PENDING,
      OR: [
        { stripePaymentIntentId: paymentIntentId },
        ...(sessionId ? [{ stripeSessionId: sessionId }] : []),
      ],
    },
    data: { status: PaymentStatus.FAILED, stripePaymentIntentId: paymentIntentId },
  });

  if (result.count === 0) {
    await prisma.payment.updateMany({
      where: { reservationId, status: PaymentStatus.PENDING },
      data: { status: PaymentStatus.FAILED, stripePaymentIntentId: paymentIntentId },
    });
  }

  const cancelled = await prisma.reservation.updateMany({
    where: { id: reservationId, status: ReservationStatus.PENDING_PAYMENT },
    data: { status: ReservationStatus.CANCELLED },
  });

  if (cancelled.count === 1) {
    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      select: { tableId: true, reservationTime: true },
    });

    if (reservation) {
      await lockService.purgeLock(tableSlotKey(reservation.tableId, reservation.reservationTime)).catch(() => undefined);
    }

    await enqueueNotificationJob('SEND_CANCELLATION_EMAIL', { reservationId });
  }
}

export const paymentService = {
  async createCheckoutSession(reservationId: string, userId: string): Promise<{ checkoutUrl: string; sessionId: string }> {
    if (!RESERVATION_ID_PATTERN.test(reservationId)) {
      throw new AppError(400, 'Invalid reservation id');
    }

    const reservation = await prisma.reservation.findUnique({
      where: { id: reservationId },
      include: { table: { include: { zone: true } } },
    });

    if (!reservation) {
      throw new AppError(404, 'Reservation not found');
    }

    if (reservation.userId !== userId) {
      throw new AppError(403, 'You do not have permission to pay for this reservation');
    }

    if (!reservation.depositRequired) {
      throw new AppError(400, 'This reservation does not require a deposit');
    }

    if (reservation.status !== ReservationStatus.PENDING_PAYMENT) {
      throw new AppError(400, 'This reservation is not awaiting payment');
    }

    const amountUsd = Number(reservation.depositAmount);
    if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
      throw new AppError(400, 'Reservation has an invalid deposit amount');
    }

    const existingPayment = await prisma.payment.findFirst({
      where: { reservationId },
      orderBy: { createdAt: 'desc' },
    });

    if (existingPayment?.status === PaymentStatus.PAID) {
      throw new AppError(409, 'The deposit for this reservation has already been paid');
    }

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      metadata: { reservationId, userId },
      payment_intent_data: { metadata: { reservationId, userId } },
      line_items: [
        {
          price_data: {
            currency: 'usd',
            unit_amount: centsOf(amountUsd),
            product_data: {
              name: 'Nile Vista Bistro — Reservation Deposit',
              description: `Refundable deposit for ${reservation.partySize} guest(s)`,
            },
          },
          quantity: 1,
        },
      ],
      success_url: `${env.APP_BASE_URL}/reservations/${reservation.id}?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.APP_BASE_URL}/reservations/${reservation.id}?checkout=cancelled`,
    });

    const sessionId = session.id;
    const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : null;

    if (existingPayment) {
      await prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          stripeSessionId: sessionId,
          stripePaymentIntentId: paymentIntentId,
          amount: amountUsd,
          currency: 'usd',
          status: PaymentStatus.PENDING,
        },
      });
    } else {
      await prisma.payment.create({
        data: {
          reservationId,
          stripeSessionId: sessionId,
          stripePaymentIntentId: paymentIntentId,
          amount: amountUsd,
          currency: 'usd',
          status: PaymentStatus.PENDING,
        },
      });
    }

    return { checkoutUrl: session.url ?? '', sessionId };
  },

  async handleWebhookEvent(rawBody: Buffer, signatureHeader: string): Promise<{ received: boolean }> {
    if (!rawBody || rawBody.length === 0) {
      throw new AppError(400, 'Webhook requires a raw JSON body');
    }

    const event = verifyStripeEventSignature(rawBody, signatureHeader);

    switch (event.type) {
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        const metadata = session.metadata ?? {};
        const reservationId = metadata.reservationId ?? '';

        if (!RESERVATION_ID_PATTERN.test(reservationId)) {
          return { received: true };
        }

        if (session.payment_status !== 'paid') {
          return { received: true };
        }

        const paymentIntentId = typeof session.payment_intent === 'string' ? session.payment_intent : null;
        await markCheckoutPaid(reservationId, session.id, paymentIntentId);
        return { received: true };
      }

      case 'payment_intent.payment_failed': {
        const intent = event.data.object as Stripe.PaymentIntent;
        const metadata = intent.metadata ?? {};
        const reservationId = metadata.reservationId ?? '';

        if (!RESERVATION_ID_PATTERN.test(reservationId)) {
          return { received: true };
        }

        await markPaymentFailed({
          reservationId,
          paymentIntentId: intent.id,
          sessionId: metadata.sessionId ?? undefined,
        });
        return { received: true };
      }

      default:
        return { received: true };
    }
  },
};