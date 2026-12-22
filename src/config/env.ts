import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters long'),
  JWT_ACCESS_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_ACCESS_TTL must be a duration like 15m, 12h or 7d')
    .default('15m'),
  CORS_ORIGIN: z.string().default('*'),
  REDIS_URL: z.union([z.string().url('REDIS_URL must be a valid URL'), z.literal('')]).optional(),
  REDIS_HOST: z.string().min(1, 'REDIS_HOST is required').default('127.0.0.1'),
  REDIS_PORT: z.coerce.number().int().min(1).max(65535).default(6379),
  REDIS_PASSWORD: z.string().optional(),
  TIMEZONE: z
    .string()
    .min(1, 'TIMEZONE (IANA name) is required, e.g. Africa/Cairo')
    .default('Africa/Cairo'),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().default('mock_webhook_secret'),
  APP_BASE_URL: z.string().url('APP_BASE_URL must be a valid URL').default('http://localhost:3000'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().email('SMTP_FROM must be a valid email address').default('reservations@nilevista.local'),
  DEPOSIT_PER_GUEST: z.coerce.number().nonnegative().default(25),
  DEPOSIT_MIN_PARTY_SIZE: z.coerce.number().int().min(1).default(6),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  console.error(JSON.stringify(parsed.error.flatten().fieldErrors, null, 2));
  process.exit(1);
}

export const env = parsed.data;