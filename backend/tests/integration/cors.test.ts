import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app';

describe('Environment-based CORS configuration', () => {
  const originalCorsOrigin = process.env.CORS_ORIGIN;

  afterEach(() => {
    if (originalCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = originalCorsOrigin;
    }
  });

  it('allows default http://localhost:5173 origin when CORS_ORIGIN is unset', async () => {
    delete process.env.CORS_ORIGIN;
    const app = createApp();

    const response = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');

    expect(response.status).toBe(200);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });

  it('allows configured CORS_ORIGIN and omits header for unconfigured origins', async () => {
    process.env.CORS_ORIGIN = 'https://app.example.com';
    const app = createApp();

    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://app.example.com');
    expect(allowedRes.status).toBe(200);
    expect(allowedRes.headers['access-control-allow-origin']).toBe('https://app.example.com');

    const blockedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example.com');
    expect(blockedRes.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('still enforces authentication on protected routes even with a valid Origin', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173';
    const app = createApp();

    const response = await request(app)
      .get('/api/bookings/me')
      .set('Origin', 'http://localhost:5173');

    expect(response.status).toBe(401);
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:5173');
  });
});
