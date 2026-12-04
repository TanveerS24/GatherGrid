import type { Request, Response, NextFunction } from 'express';
import { createApp } from './app.js';
import { connectDatabase, isEnvValid, envValidationError } from './config/index.js';
import { logger, logStartupConfigReport } from './common/logger.js';

logStartupConfigReport();

/**
 * Vercel serverless Express entrypoint.
 * Reuses cached MongoDB connections across invocations and never calls app.listen().
 */
const app = createApp({
  beforeRoutes: async (req: Request, res: Response, next: NextFunction) => {
    if (req.path === '/health' || req.path === '/api/health') {
      return next();
    }

    if (!isEnvValid()) {
      logger.error(
        {
          stage: 'serverless_config_check',
          requestId: req.id,
          errorCategory: 'CONFIGURATION_ERROR',
          errorMessage: envValidationError,
        },
        'Request rejected: server environment configuration is incomplete',
      );
      res.status(503).json({
        status: 'error',
        code: 'CONFIGURATION_ERROR',
        message: 'Server configuration is incomplete',
        requestId: String(req.id),
      });
      return;
    }

    try {
      await connectDatabase();
      next();
    } catch (err) {
      logger.error(
        {
          stage: 'serverless_db_connect',
          requestId: req.id,
          errorCategory: 'DATABASE_ERROR',
          err,
        },
        'Database connection failed in serverless handler',
      );
      res.status(503).json({
        status: 'error',
        code: 'DATABASE_UNAVAILABLE',
        message: 'Database is currently unavailable',
        requestId: String(req.id),
      });
    }
  },
});

export default app;
