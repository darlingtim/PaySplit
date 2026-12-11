import { z } from 'zod';

export const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  SENTRY_DSN: z.string().optional().default(''),
  DIRECT_URL: z.string().optional(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('1d'),
  RESEND_API_KEY: z.string().min(1),
  EMAIL_FROM: z.email().default('onboarding@resend.dev'),
  FRONTEND_URL: z.url().optional(),
  DOJAH_BASE_URL: z.url().default('https://sandbox.dojah.io'),
  DOJAH_APP_ID: z.string().min(1),
  DOJAH_API_KEY: z.string().min(1),
  DOJAH_WEBHOOK_SECRET: z.string().optional(),
  PAYSTACK_BASE_URL: z.url().default('https://api.paystack.co'),
  PAYSTACK_SECRET_KEY: z.string().min(1),

});

export type EnvConfig = z.infer<typeof envSchema>;

export function validateEnv(config: Record<string, unknown>): EnvConfig {
  const parsed = envSchema.safeParse(config);
  if (!parsed.success) {
    const errors = parsed.error.issues
      .map((i) => `${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${errors}`);
  }
  return parsed.data;
}

