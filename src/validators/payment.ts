import { z } from 'zod';

export const createCheckoutSchema = z.object({
  reservationId: z.string().uuid('reservationId must be a valid UUID'),
});

export type CreateCheckoutDTO = z.infer<typeof createCheckoutSchema>;