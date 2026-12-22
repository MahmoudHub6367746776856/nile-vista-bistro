import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import Stripe from 'stripe';
import { env } from './env';
import { AppError } from '../utils/AppError';

/**
 * Real Stripe SDK usage requires STRIPE_SECRET_KEY. In development and test
 * environments we fall back to a mock-compatible client that mimics the
 * minimal surface our payment flow depends on, so the entire deposit/webhook
 * pipeline can be exercised without external credentials.
 */
export const stripeIsMock: boolean = !env.STRIPE_SECRET_KEY;

export const stripe: Stripe = stripeIsMock
  ? (createMockStripeClient() as unknown as Stripe)
  : new Stripe(env.STRIPE_SECRET_KEY!);

function createMockStripeClient() {
  return {
    checkout: {
      sessions: {
        async create(params: {
          mode: string;
          metadata?: { reservationId?: string; userId?: string };
          payment_intent_data?: { metadata?: Record<string, string> };
        }): Promise<Stripe.Checkout.Session> {
          const sessionId = `cs_mock_${randomUUID()}`;
          const intentId = `pi_mock_${randomUUID()}`;
          const reservationId = params.metadata?.reservationId ?? '';
          const url = `${env.APP_BASE_URL}/payments/mock-checkout?session_id=${encodeURIComponent(sessionId)}&reservation_id=${encodeURIComponent(reservationId)}`;

          return {
            id: sessionId,
            object: 'checkout.session',
            mode: params.mode as Stripe.Checkout.Session.Mode,
            url,
            metadata: params.metadata ?? {},
            payment_intent: intentId,
            payment_status: 'unpaid',
            created: Math.floor(Date.now() / 1000),
            currency: 'usd',
            livemode: false,
            status: 'open',
          } as unknown as Stripe.Checkout.Session;
        },
      },
    },
  };
}

interface StripeSignatureParts {
  timestamp: string;
  signatures: string[];
}

/**
 * Matches the Stripe SDK's default timeline tolerance (300 seconds). A signed
 * payload outside this window is rejected as a replay even when the HMAC is
 * cryptographically valid.
 */
const SIGNATURE_TOLERANCE_SECONDS = 300;

export function parseSignatureHeader(signatureHeader: string): StripeSignatureParts | null {
  const pairs = signatureHeader.trim().split(/\s*,\s*/);
  let timestamp: string | undefined;
  const signatures: string[] = [];

  for (const pair of pairs) {
    const separatorIndex = pair.indexOf('=');
    if (separatorIndex === -1) {
      continue;
    }
    const key = pair.slice(0, separatorIndex);
    const value = pair.slice(separatorIndex + 1);
    if (key === 't') {
      timestamp = value;
    } else if (key === 'v1') {
      signatures.push(value);
    }
  }

  if (!timestamp || signatures.length === 0) {
    return null;
  }
  return { timestamp, signatures };
}

function safeSignatureCompare(a: string, b: string): boolean {
  const aBuffer = Buffer.from(a);
  const bBuffer = Buffer.from(b);
  if (aBuffer.length !== bBuffer.length) {
    return false;
  }
  return timingSafeEqual(aBuffer, bBuffer);
}

/**
 * Verifies the Stripe-like webhook signature. With a real STRIPE_SECRET_KEY the
 * official SDK verifier is used; otherwise the same t=,v1= HMAC scheme is
 * reproduced locally so the security posture (no signature -> 400, wrong
 * signature -> 400) is identical in every environment.
 */
export function verifyStripeEventSignature(rawBody: Buffer, signatureHeader: string): Stripe.Event {
  if (!signatureHeader) {
    throw new AppError(400, 'Missing Stripe signature header');
  }

  const parts = parseSignatureHeader(signatureHeader);
  if (!parts) {
    throw new AppError(400, 'Malformed Stripe signature header');
  }

  const webhookSecret = env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    throw new AppError(500, 'STRIPE_WEBHOOK_SECRET is not configured');
  }

  if (!stripeIsMock) {
    try {
      return stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
    } catch {
      throw new AppError(400, 'Invalid webhook signature');
    }
  }

  const timestampSeconds = Number(parts.timestamp);
  if (!Number.isFinite(timestampSeconds)) {
    throw new AppError(400, 'Malformed Stripe signature header');
  }

  const ageSeconds = Math.abs(Math.floor(Date.now() / 1000) - timestampSeconds);
  if (ageSeconds > SIGNATURE_TOLERANCE_SECONDS) {
    throw new AppError(400, 'Stripe webhook signature timestamp is outside the tolerance window');
  }

  const signedPayload = `${parts.timestamp}.${rawBody.toString('utf8')}`;
  const expected = createHmac('sha256', webhookSecret).update(signedPayload).digest('hex');
  const valid = parts.signatures.some((signature) => safeSignatureCompare(expected, signature));

  if (!valid) {
    throw new AppError(400, 'Invalid webhook signature');
  }

  try {
    return JSON.parse(rawBody.toString('utf8')) as Stripe.Event;
  } catch {
    throw new AppError(400, 'Webhook payload must be valid JSON');
  }
}