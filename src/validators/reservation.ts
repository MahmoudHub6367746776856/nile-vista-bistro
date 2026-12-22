import { ReservationStatus } from '@prisma/client';
import { z } from 'zod';

const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'date must be in YYYY-MM-DD format');

const timeSchema = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, 'time must be in HH:mm (24-hour) format');

const isoDateTimeSchema = z.string().datetime({
  offset: true,
  message: 'reservationTime must be a valid ISO 8601 datetime with a timezone offset',
});

const partySizeSchema = z
  .number()
  .int('partySize must be a whole number')
  .min(1, 'partySize must be at least 1')
  .max(20, 'partySize must not exceed 20');

const tableIdSchema = z.string().uuid('tableId must be a valid UUID');

export const searchAvailabilitySchema = z.object({
  date: dateSchema,
  time: timeSchema,
  partySize: z.coerce
    .number()
    .int('partySize must be a whole number')
    .min(1, 'partySize must be at least 1')
    .max(20, 'partySize must not exceed 20'),
  zoneId: z.string().uuid('zoneId must be a valid UUID').optional(),
});

export const holdTableSchema = z.object({
  tableId: tableIdSchema,
  reservationTime: isoDateTimeSchema,
  partySize: partySizeSchema,
});

export const createReservationSchema = z.object({
  tableId: tableIdSchema,
  reservationTime: isoDateTimeSchema,
  partySize: partySizeSchema,
  specialRequests: z.string().trim().max(500, 'specialRequests must not exceed 500 characters').optional(),
  holdToken: z.string().uuid('holdToken must be a valid UUID').optional(),
});

export const updateReservationStatusSchema = z.object({
  status: z.enum(
    [
      ReservationStatus.SEATED,
      ReservationStatus.COMPLETED,
      ReservationStatus.CANCELLED,
      ReservationStatus.NO_SHOW,
    ],
    {
      errorMap: () => ({
        message: `status must be one of: ${ReservationStatus.SEATED}, ${ReservationStatus.COMPLETED}, ${ReservationStatus.CANCELLED}, ${ReservationStatus.NO_SHOW}`,
      }),
    },
  ),
});

export type SearchAvailabilityDTO = z.infer<typeof searchAvailabilitySchema>;
export type HoldTableDTO = z.infer<typeof holdTableSchema>;
export type CreateReservationDTO = z.infer<typeof createReservationSchema>;
export type UpdateReservationStatusDTO = z.infer<typeof updateReservationStatusSchema>;