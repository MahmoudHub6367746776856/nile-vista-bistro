import { Role } from '@prisma/client';
import { z } from 'zod';

const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{7,14}$/, 'phone must be a valid phone number (8 to 15 digits, optional leading +)');

const passwordSchema = z
  .string()
  .min(8, 'password must be at least 8 characters long')
  .max(72, 'password must not exceed 72 characters')
  .regex(/[a-zA-Z]/, 'password must contain at least one letter')
  .regex(/\d/, 'password must contain at least one digit');

const emailSchema = z.string().trim().toLowerCase().email('email must be a valid email address');

const fullNameSchema = z
  .string()
  .trim()
  .min(2, 'fullName must be at least 2 characters long')
  .max(100, 'fullName must not exceed 100 characters');

export const registerSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  dietaryNotes: z.string().trim().max(500, 'dietaryNotes must not exceed 500 characters').optional(),
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'password is required'),
});

export const createStaffSchema = z.object({
  fullName: fullNameSchema,
  email: emailSchema,
  phone: phoneSchema,
  password: passwordSchema,
  role: z.enum([Role.HOSTESS, Role.MANAGER], {
    errorMap: () => ({ message: `role must be one of: ${Role.HOSTESS}, ${Role.MANAGER}` }),
  }),
});

export type RegisterDTO = z.infer<typeof registerSchema>;
export type LoginDTO = z.infer<typeof loginSchema>;
export type CreateStaffDTO = z.infer<typeof createStaffSchema>;