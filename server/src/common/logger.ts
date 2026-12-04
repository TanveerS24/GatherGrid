import pino from 'pino';
import { env, envValidationReport, isEnvValid } from '../config/env.js';

/**
 * Structured logger using Pino with automatic redaction of sensitive fields.
 * Uses pino-pretty in development for human-readable output.
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  base: {
    service: 'gathergrid-server',
    environment: env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.accessToken',
      '*.refreshToken',
      '*.secret',
      '*.MONGODB_URI',
      '*.JWT_ACCESS_SECRET',
      '*.JWT_REFRESH_SECRET',
    ],
    censor: '[REDACTED]',
  },
  transport:
    env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: {
            colorize: true,
            translateTime: 'SYS:standard',
            ignore: 'pid,hostname',
          },
        }
      : undefined,
  serializers: {
    err: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
    res: pino.stdSerializers.res,
  },
});

let envLogged = false;

/**
 * Log sanitized environment configuration status once at startup.
 */
export function logStartupConfigReport(): void {
  if (envLogged) return;
  envLogged = true;

  const summary = envValidationReport.map((item) => ({
    name: item.name,
    exists: item.exists,
    valid: item.valid,
    required: item.required,
  }));

  if (isEnvValid()) {
    logger.info({ stage: 'startup_config', valid: true, variables: summary }, 'Environment configuration validated');
  } else {
    logger.error({ stage: 'startup_config', valid: false, variables: summary }, 'Environment configuration invalid');
  }
}
