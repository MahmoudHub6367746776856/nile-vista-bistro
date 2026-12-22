import { ReservationStatus, TableStatus } from '@prisma/client';
import { z } from 'zod';

export const todayOpsQuerySchema = z.object({
  shift: z.enum(['lunch', 'dinner']).optional(),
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

export const updateTableStatusSchema = z.object({
  status: z.enum(
    [
      TableStatus.AVAILABLE,
      TableStatus.OCCUPIED,
      TableStatus.CLEANING,
      TableStatus.MAINTENANCE,
    ],
    {
      errorMap: () => ({
        message: `status must be one of: ${TableStatus.AVAILABLE}, ${TableStatus.OCCUPIED}, ${TableStatus.CLEANING}, ${TableStatus.MAINTENANCE}`,
      }),
    },
  ),
});

export const walkInSchema = z
  .object({
    partySize: z
      .number()
      .int('partySize must be a whole number')
      .min(1, 'partySize must be at least 1')
      .max(20, 'partySize must not exceed 20'),
    zoneId: z.string().uuid('zoneId must be a valid UUID').optional(),
    tableId: z.string().uuid('tableId must be a valid UUID').optional(),
    guestName: z
      .string()
      .trim()
      .min(1, 'guestName must not be empty')
      .max(60, 'guestName must not exceed 60 characters')
      .optional(),
    phone: z
      .string()
      .trim()
      .regex(/^\+?[0-9 ]{8,18}$/, 'phone must be a valid phone number')
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.tableId === undefined && value.zoneId === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['tableId'],
        message: 'Provide a tableId or a preferred zoneId for auto-assignment',
      });
    }
  });

export type TodayOpsQueryDTO = z.infer<typeof todayOpsQuerySchema>;
export type UpdateReservationStatusDTO = z.infer<typeof updateReservationStatusSchema>;
export type UpdateTableStatusDTO = z.infer<typeof updateTableStatusSchema>;
export type WalkInDTO = z.infer<typeof walkInSchema>;