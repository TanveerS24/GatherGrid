import { createApp } from './appFactory.js';
import { isEnvValid, envValidationError } from './config/env.js';
import { connectDatabase } from './config/db.js';
import { logger, logStartupConfigReport } from './common/logger.js';

logStartupConfigReport();

/**
 * Default Express application export for Vercel serverless runtime (/var/task/app.js).
 * Connects lazily to MongoDB per request (reusing globalThis cached connection)
 * and never calls app.listen() or process.exit().
 */
const app = createApp({
  beforeRoutes: async (req, res, next) => {
    if (req.path === '/health' || req.path === '/api/health' || req.path === '/api/v1/health') {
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
