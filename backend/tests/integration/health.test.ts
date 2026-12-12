import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app';

describe('GET /api/health & Error Handling', () => {
  const app = createApp();

  it('returns HTTP 200 with status "ok" and a valid ISO-8601 timestamp', async () => {
    const response = await request(app).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.body.status).toBe('ok');
    expect(typeof response.body.timestamp).toBe('string');

    const parsedDate = new Date(response.body.timestamp);
    expect(Number.isNaN(parsedDate.getTime())).toBe(false);
    expect(parsedDate.toISOString()).toBe(response.body.timestamp);
  });

  it('returns HTTP 404 with consistent JSON error structure for unknown API routes', async () => {
    const response = await request(app).get('/api/non-existent-route');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({
      error: {
        code: 'NOT_FOUND',
        message: expect.any(String)
      }
    });
    expect(response.body.error.message.length).toBeGreaterThan(0);
  });
});
