import { envSchema } from '@gathergrid/shared';
import type { EnvConfig } from '@gathergrid/shared';

export interface EnvVariableStatus {
  name: string;
  exists: boolean;
  valid: boolean;
  required: boolean;
}

const REQUIRED_VARS = new Set([
  'MONGODB_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
]);

const TRACKED_VARS = [
  'NODE_ENV',
  'PORT',
  'MONGODB_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'JWT_ACCESS_EXPIRES_IN',
  'JWT_REFRESH_EXPIRES_IN',
  'CORS_ORIGINS',
  'LOG_LEVEL',
  'GEOCODE_USER_AGENT',
  'SMTP_HOST',
  'SMTP_PORT',
  'SMTP_USER',
  'SMTP_PASS',
] as const;

const parsed = envSchema.safeParse(process.env);

const invalidPaths = new Set(
  parsed.success ? [] : parsed.error.issues.map((issue) => String(issue.path[0] ?? '')),
);

/**
 * Sanitized validation report for all tracked environment variables.
 * Never includes actual values or secrets.
 */
export const envValidationReport: EnvVariableStatus[] = TRACKED_VARS.map((name) => {
  const raw = process.env[name];
  const exists = typeof raw === 'string' && raw.length > 0;
  const required = REQUIRED_VARS.has(name);
  const valid = !invalidPaths.has(name) && (!required || exists);
  return { name, exists, valid, required };
});

export const envValidationError: string | null = parsed.success
  ? null
  : parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');

export function isEnvValid(): boolean {
  return parsed.success;
}

/**
 * Validated environment configuration.
 * In serverless mode (Vercel), falls back to safe non-operational placeholders if
 * required variables are missing so the app can boot and return controlled 503 diagnostics
 * instead of crashing with an opaque FUNCTION_INVOCATION_FAILED.
 */
export const env: EnvConfig = parsed.success
  ? parsed.data
  : {
      NODE_ENV: (process.env.NODE_ENV as EnvConfig['NODE_ENV']) || 'production',
      PORT: Number(process.env.PORT) || 4000,
      MONGODB_URI: '',
      JWT_ACCESS_SECRET: '',
      JWT_REFRESH_SECRET: '',
      JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
      JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
      CORS_ORIGINS: process.env.CORS_ORIGINS || '',
      LOG_LEVEL: (process.env.LOG_LEVEL as EnvConfig['LOG_LEVEL']) || 'info',
      GEOCODE_USER_AGENT: process.env.GEOCODE_USER_AGENT || 'GatherGrid/1.0',
    };
