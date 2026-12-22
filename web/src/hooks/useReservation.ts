import { useCallback, useState } from 'react';
import { paymentsApi } from '../api/payments';
import { reservationsApi } from '../api/reservations';
import type { CheckoutResult, CreateReservationPayload, Reservation } from '../types';

export interface ReservationFlowState {
  creating: boolean;
  error: string | null;
  create: (payload: CreateReservationPayload) => Promise<Reservation>;
  checkout: (reservationId: string) => Promise<CheckoutResult>;
  resetError: () => void;
}

/**
 * Executes booking creation (POST /reservations) and deposit checkout
 * (POST /payments/create-checkout) for the wizard's final steps.
 */
export function useReservation(): ReservationFlowState {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useCallback(async (payload: CreateReservationPayload): Promise<Reservation> => {
    setCreating(true);
    setError(null);
    try {
      const result = await reservationsApi.create(payload);
      return result.reservation;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to complete your booking.');
      throw caught;
    } finally {
      setCreating(false);
    }
  }, []);

  const checkout = useCallback(async (reservationId: string): Promise<CheckoutResult> => {
    setError(null);
    return paymentsApi.createCheckout(reservationId);
  }, []);

  const resetError = useCallback(() => setError(null), []);

  return { creating, error, create, checkout, resetError };
}