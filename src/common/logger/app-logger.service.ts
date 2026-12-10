import { Injectable, LoggerService } from '@nestjs/common';

const SENSITIVE_KEYS = new Set([
  'password',
  'confirmpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'authorization',
  'bvn',
  'nin',
  'secret',
  'apikey',
  'x-paystack-signature',
]);

export function redactSensitiveData(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactSensitiveData);
  }
  if (value !== null && typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      sanitized[k] = SENSITIVE_KEYS.has(k.toLowerCase())
        ? '[REDACTED]'
        : redactSensitiveData(v);
    }
    return sanitized;
  }
  return value;
}

@Injectable()
export class AppLogger implements LoggerService {
  private write(level: string, message: unknown, context?: string, meta?: unknown) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      context: context ?? 'App',
      message: redactSensitiveData(message),
      ...(meta !== undefined ? { meta: redactSensitiveData(meta) } : {}),
    };
    console.log(JSON.stringify(entry));
  }

  log(message: unknown, context?: string) {
    this.write('info', message, context);
  }
  error(message: unknown, trace?: string, context?: string) {
    this.write('error', message, context, trace ? { trace } : undefined);
  }
  warn(message: unknown, context?: string) {
    this.write('warn', message, context);
  }
  debug(message: unknown, context?: string) {
    this.write('debug', message, context);
  }
}