import type { Request, Response, NextFunction } from 'express';
import { createApp } from './app.js';
import { connectDatabase } from './config/db.js';
import { logger } from './common/logger.js';

/**
 * Vercel serverless Express entrypoint.
 * Reuses cached MongoDB connections across invocations and never calls app.listen().
 */
const app = createApp({
  beforeRoutes: async (req: Request, _res: Response, next: NextFunction) => {
    if (req.path === '/health') {
      return next();
    }

    try {
      await connectDatabase();
      next();
    } catch (err) {
      logger.error({ err }, 'Database connection failed in serverless handler');
      next(err);
    }
  },
});

export default app;
