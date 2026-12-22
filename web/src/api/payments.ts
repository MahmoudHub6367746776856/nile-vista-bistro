import { client, extractData } from './client';
import type { ApiEnvelope, CheckoutResult } from '../types';

export const paymentsApi = {
  async createCheckout(reservationId: string): Promise<CheckoutResult> {
    const response = await client.post<ApiEnvelope<CheckoutResult>>('/payments/create-checkout', {
      reservationId,
    });
    return extractData(response);
  },
};