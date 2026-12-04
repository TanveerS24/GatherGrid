import type { Request, Response, NextFunction } from 'express';
import { AppError } from '../../common/errors/index.js';
import { logger } from '../../common/logger.js';
import { authService, type TokenPayload } from './auth.service.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: TokenPayload;
    }
  }
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const hasSessionCookie = Boolean(req.cookies?.session_token);
  const hasBearerHeader = Boolean(req.headers.authorization?.startsWith('Bearer '));
  const token =
    req.cookies?.session_token ||
    (hasBearerHeader && req.headers.authorization
      ? req.headers.authorization.slice(7)
      : null);

  if (!token) {
    logger.info(
      {
        stage: 'auth_authenticate',
        requestId: req.id,
        hasSessionCookie,
        hasBearerHeader,
        tokenVerified: false,
      },
      'Authentication rejected: missing token',
    );
    throw AppError.unauthorized('Authentication is mandatory to continue');
  }

  try {
    const payload = authService.verifyToken(token);
    req.user = payload;
    logger.info(
      {
        stage: 'auth_authenticate',
        requestId: req.id,
        hasSessionCookie,
        hasBearerHeader,
        tokenVerified: true,
        userId: payload.userId,
      },
      'Authentication verified',
    );
    next();
  } catch (err) {
    logger.info(
      {
        stage: 'auth_authenticate',
        requestId: req.id,
        hasSessionCookie,
        hasBearerHeader,
        tokenVerified: false,
      },
      'Authentication rejected: token verification failed',
    );
    throw err;
  }
}
