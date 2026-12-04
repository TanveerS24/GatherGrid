import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoSanitize from 'express-mongo-sanitize';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { logger } from './common/logger.js';
import { requestIdMiddleware, errorHandler, notFoundHandler } from './common/middleware/index.js';
import { healthRoutes } from './modules/health/health.routes.js';
import { authRoutes } from './modules/auth/auth.routes.js';
import { geoRoutes } from './modules/geo/geo.routes.js';
import { activitiesRoutes } from './modules/activities/activities.routes.js';
import { registrationsRoutes } from './modules/registrations/registrations.routes.js';
import { organizersRoutes } from './modules/organizers/organizers.routes.js';

export interface CreateAppOptions {
  beforeRoutes?: express.RequestHandler;
}

function getAllowedCorsOrigins(): string[] {
  const configured = env.CORS_ORIGINS.split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  // In production, do not rely on localhost defaults; include Vercel deployment URLs if present.
  const origins =
    env.NODE_ENV === 'production'
      ? configured.filter((origin) => !origin.includes('localhost') && !origin.includes('127.0.0.1'))
      : configured;

  if (process.env.VERCEL_URL) {
    origins.push(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }

  return Array.from(new Set(origins));
}

/**
 * Create and configure the Express application.
 * Separated from app.ts and server.ts so app.ts has a single default export
 * and tests can instantiate isolated apps without starting a listener.
 */
export function createApp(options?: CreateAppOptions): express.Application {
  const app = express();
  app.set('trust proxy', 1);

  // ── Security ──────────────────────────────────────────
  app.use(helmet());
  const allowedOrigins = getAllowedCorsOrigins();
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );
  app.use(mongoSanitize());

  // ── Parsing ───────────────────────────────────────────
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));
  app.use(cookieParser());

  // ── Request ID ────────────────────────────────────────
  app.use(requestIdMiddleware);

  // ── HTTP Request/Response Structured Logging ──────────
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      if (req.originalUrl === '/health' || req.originalUrl === '/ready') {
        return;
      }
      logger.info(
        {
          requestId: req.id,
          method: req.method,
          url: req.originalUrl,
          statusCode: res.statusCode,
          durationMs: Date.now() - start,
        },
        'HTTP request completed',
      );
    });
    next();
  });

  // ── Pre-route Hook (e.g. serverless DB connection) ───
  if (options?.beforeRoutes) {
    app.use(options.beforeRoutes);
  }

  // ── Routes ────────────────────────────────────────────
  app.use(healthRoutes);
  app.use('/api', healthRoutes);
  app.use('/api/v1', healthRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/geo', geoRoutes);
  app.use('/api/v1/activities', activitiesRoutes);
  app.use('/api/v1/registrations', registrationsRoutes);
  app.use('/api/v1/organizers', organizersRoutes);

  // ── 404 + Error Handler ───────────────────────────────
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
