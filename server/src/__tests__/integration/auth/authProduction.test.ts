import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { envSchema } from '@gathergrid/shared';
import { createApp } from '../../../appFactory.js';
import { env } from '../../../config/env.js';
import { connectTestDatabase, clearTestDatabase, disconnectTestDatabase } from '../../helpers/dbHelper.js';

describe('Auth & Production Diagnostics (Integration)', () => {
  const app = createApp();

  beforeAll(async () => {
    await connectTestDatabase();
  });

  beforeEach(async () => {
    await clearTestDatabase();
  });

  afterAll(async () => {
    await disconnectTestDatabase();
  });

  it('logs in with valid credentials and sets HttpOnly, SameSite=Lax, Path=/ session cookie', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Dev',
      email: 'alice@gathergrid.test',
      password: 'StrongPassword123!',
      role: 'participant',
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'alice@gathergrid.test',
      password: 'StrongPassword123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.data.email).toBe('alice@gathergrid.test');
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies).toBeDefined();
    expect(cookies[0]).toContain('session_token=');
    expect(cookies[0]).toContain('HttpOnly');
    expect(cookies[0]).toContain('SameSite=Lax');
    expect(cookies[0]).toContain('Path=/');
  });

  it('rejects invalid password with 401 Unauthorized', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Bob Dev',
      email: 'bob@gathergrid.test',
      password: 'StrongPassword123!',
      role: 'participant',
    });

    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@gathergrid.test',
      password: 'WrongPassword!',
    });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('rejects nonexistent user with 401 Unauthorized', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'nobody@gathergrid.test',
      password: 'StrongPassword123!',
    });

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 (never 500) on GET /api/v1/auth/me when cookie is missing', async () => {
    const res = await request(app).get('/api/v1/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
    expect(res.body.requestId).toBeDefined();
  });

  it('returns 401 on GET /api/v1/auth/me when JWT is invalid', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', ['session_token=not-a-valid-jwt']);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('returns 401 on GET /api/v1/auth/me when JWT is expired', async () => {
    const expiredToken = jwt.sign(
      { userId: '000000000000000000000001', role: 'participant' },
      env.JWT_ACCESS_SECRET,
      { expiresIn: -10 },
    );

    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', [`session_token=${expiredToken}`]);

    expect(res.status).toBe(401);
    expect(res.body.code).toBe('UNAUTHORIZED');
  });

  it('returns 200 with user profile on GET /api/v1/auth/me when authenticated', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Clara Dev',
      email: 'clara@gathergrid.test',
      password: 'StrongPassword123!',
      role: 'participant',
    });

    const cookies = reg.headers['set-cookie'] as unknown as string[];
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', cookies);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('clara@gathergrid.test');
    expect(res.body.data).not.toHaveProperty('passwordHash');
  });

  it('supports refresh token rotation and logout cookie clearing', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Dan Dev',
      email: 'dan@gathergrid.test',
      password: 'StrongPassword123!',
      role: 'participant',
    });
    const cookies = reg.headers['set-cookie'] as unknown as string[];

    const refreshRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', cookies);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.refreshed).toBe(true);
    expect(refreshRes.headers['set-cookie']).toBeDefined();

    const unauthRefresh = await request(app).post('/api/v1/auth/refresh');
    expect(unauthRefresh.status).toBe(401);

    const logoutRes = await request(app).post('/api/v1/auth/logout').set('Cookie', cookies);
    expect(logoutRes.status).toBe(200);
    const cleared = logoutRes.headers['set-cookie'] as unknown as string[];
    expect(cleared[0]).toContain('session_token=;');
    expect(cleared[0]).toContain('Path=/');
  });

  it('returns controlled 503 DATABASE_UNAVAILABLE when database error occurs', async () => {
    const dbDownApp = createApp({
      beforeRoutes: (_req, _res, next) => {
        const err = new Error('Server selection timed out');
        err.name = 'MongoServerSelectionError';
        next(err);
      },
    });

    const res = await request(dbDownApp).post('/api/v1/auth/login').send({
      email: 'alice@gathergrid.test',
      password: 'StrongPassword123!',
    });

    expect(res.status).toBe(503);
    expect(res.body.code).toBe('DATABASE_UNAVAILABLE');
    expect(res.body.requestId).toBeDefined();
  });

  it('detects missing required production configuration in envSchema', () => {
    const result = envSchema.safeParse({ NODE_ENV: 'production' });
    expect(result.success).toBe(false);
    if (!result.success) {
      const missingFields = result.error.issues.map((i) => i.path.join('.'));
      expect(missingFields).toContain('MONGODB_URI');
      expect(missingFields).toContain('JWT_ACCESS_SECRET');
      expect(missingFields).toContain('JWT_REFRESH_SECRET');
    }
  });

  it('exposes sanitized diagnostic info at GET /api/health and GET /api/v1/health', async () => {
    const res = await request(app).get('/api/health');
    const v1Res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(v1Res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('gathergrid-server');
    expect(res.body.db).toBe('connected');
    expect(res.body.configValid).toBe(true);
    expect(res.body).not.toHaveProperty('MONGODB_URI');
    expect(res.body).not.toHaveProperty('JWT_ACCESS_SECRET');
  });
});
