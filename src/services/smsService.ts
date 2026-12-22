import { randomUUID } from 'node:crypto';

export interface SmsPayload {
  to: string;
  body: string;
  reservationId: string;
}

/**
 * Simulated SMS gateway. In production this would call an SMS provider
 * (Twilio, Vonage, ...); today it produces a dispatch log entry with a stable
 * message id so the BullMQ job lifecycle is fully exercised.
 */
export const smsService = {
  async send(payload: SmsPayload): Promise<{ messageId: string }> {
    const messageId = `sms_mock_${randomUUID()}`;
    console.log(`[sms:mock] to="${payload.to}" messageId=${messageId} body="${payload.body}"`);
    return { messageId };
  },
};