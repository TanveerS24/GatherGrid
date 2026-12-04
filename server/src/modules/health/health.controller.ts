import type { Request, Response } from 'express';
import type { HealthResponse, ReadinessResponse } from '@gathergrid/shared';
import { env, isEnvValid, isDatabaseReady } from '../../config/index.js';

/**
 * GET /health and GET /api/health — sanitized service & DB diagnostic check.
 */
export function getHealth(_req: Request, res: Response): void {
  const dbReady = isDatabaseReady();
  const configValid = isEnvValid();
  const response: HealthResponse & {
    service: string;
    version: string;
    environment: string;
    db: 'connected' | 'disconnected';
    configValid: boolean;
  } = {
    status: 'ok',
    service: 'gathergrid-server',
    version: '0.1.0',
    environment: env.NODE_ENV,
    db: dbReady ? 'connected' : 'disconnected',
    configValid,
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  };
  res.json(response);
}

/**
 * GET /ready and GET /api/ready — readiness check including database connectivity.
 */
export function getReadiness(_req: Request, res: Response): void {
  const dbReady = isDatabaseReady();
  const response: ReadinessResponse = {
    status: dbReady ? 'ok' : 'error',
    db: dbReady ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  };
  res.status(dbReady ? 200 : 503).json(response);
}
