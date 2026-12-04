import type { Request, Response, NextFunction } from 'express';
import type { ApiErrorResponse } from '@gathergrid/shared';
import { AppError } from '../errors/index.js';
import { logger } from '../logger.js';
import { ZodError } from 'zod';

function isDatabaseError(err: Error): boolean {
  const name = err.name || '';
  return (
    name.includes('MongoServerSelectionError') ||
    name.includes('MongoNetworkError') ||
    name.includes('MongooseServerSelectionError') ||
    name.includes('MongoTopologyClosedError')
  );
}

/**
 * Global error handling middleware.
 * Converts all errors into a consistent ApiErrorResponse format.
 * Logs structured diagnostics internally while only exposing safe messages to clients.
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction,
): void {
  // Handle Zod validation errors
  if (err instanceof ZodError) {
    logger.warn(
      {
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        statusCode: 400,
        errorCategory: 'VALIDATION_ERROR',
        errorMessage: 'Validation error',
      },
      'Request validation failed',
    );
    const response: ApiErrorResponse = {
      status: 'error',
      message: 'Validation error',
      code: 'VALIDATION_ERROR',
      requestId: String(req.id),
      details: err.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    };
    res.status(400).json(response);
    return;
  }

  // Handle known operational errors
  if (err instanceof AppError) {
    const logPayload = {
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
      statusCode: err.statusCode,
      errorCategory: 'OPERATIONAL_ERROR',
      errorCode: err.code,
      errorMessage: err.message,
      ...(err.isOperational ? {} : { stack: err.stack }),
    };

    if (!err.isOperational) {
      logger.error(logPayload, 'Unexpected application error');
    } else {
      logger.info(logPayload, 'Operational request error');
    }

    const response: ApiErrorResponse = {
      status: 'error',
      message: err.message,
      code: err.code,
      requestId: String(req.id),
      details: err.details,
    };
    res.status(err.statusCode).json(response);
    return;
  }

  // Handle database connectivity / topology errors gracefully
  if (isDatabaseError(err)) {
    logger.error(
      {
        requestId: req.id,
        method: req.method,
        url: req.originalUrl,
        statusCode: 503,
        errorCategory: 'DATABASE_ERROR',
        errorMessage: err.message,
        stack: err.stack,
      },
      'Database unavailable during request',
    );

    const response: ApiErrorResponse = {
      status: 'error',
      message: 'Database is currently unavailable',
      code: 'DATABASE_UNAVAILABLE',
      requestId: String(req.id),
    };
    res.status(503).json(response);
    return;
  }

  // Unknown errors — log full details internally, return generic safe message
  logger.error(
    {
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
      statusCode: 500,
      errorCategory: 'INTERNAL_ERROR',
      errorMessage: err.message,
      stack: err.stack,
    },
    'Unhandled error',
  );

  const response: ApiErrorResponse = {
    status: 'error',
    message: 'Internal server error',
    code: 'INTERNAL_ERROR',
    requestId: String(req.id),
  };
  res.status(500).json(response);
}
