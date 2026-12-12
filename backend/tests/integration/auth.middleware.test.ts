import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { authenticate, authorize } from '../../src/middleware/auth.middleware';
import { errorHandler } from '../../src/middleware/errorHandler';
import { resetTestDatabase, testPrisma } from '../helpers/db';

function createTestHarnessApp() {
  const app = express();

  app.get('/test/protected', authenticate, (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.get('/test/admin', authenticate, authorize('ADMIN'), (req, res) => {
    res.status(200).json({ user: req.user });
  });

  app.use(errorHandler);
  return app;
}

describe('JWT Authentication & Role Authorization Middleware', () => {
  const app = createTestHarnessApp();
  const secret = process.env.JWT_SECRET!;

  beforeEach(async () => {
    await resetTestDatabase();
    await testPrisma.user.createMany({
      data: [
        {
          id: 'user-123',
          name: 'Active User',
          email: 'active-user@example.com',
          passwordHash: 'hashed-password-placeholder',
          role: 'USER'
        },
        {
          id: 'admin-123',
          name: 'Active Admin',
          email: 'active-admin@example.com',
          passwordHash: 'hashed-password-placeholder',
          role: 'ADMIN'
        }
      ]
    });
  });

  afterAll(async () => {
    await resetTestDatabase();
    await testPrisma.$disconnect();
  });

  describe('authenticate middleware', () => {
    it('returns HTTP 401 when Authorization header is missing', async () => {
      const response = await request(app).get('/test/protected');

      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        error: {
          code: 'UNAUTHORIZED',
          message: expect.any(String)
        }
      });
    });

    it('returns HTTP 401 when Authorization header is malformed', async () => {
      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', 'Token some-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 401 for an invalid JWT', async () => {
      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', 'Bearer invalid.jwt.token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 401 for a JWT signed with a wrong secret', async () => {
      const wrongSigToken = jwt.sign(
        { userId: 'user-123', role: 'USER' },
        'wrong-signing-secret',
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', `Bearer ${wrongSigToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 401 for a JWT with an invalid role claim', async () => {
      const invalidRoleToken = jwt.sign(
        { userId: 'user-123', role: 'SUPERADMIN' },
        secret,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', `Bearer ${invalidRoleToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 401 for a JWT with an empty userId claim', async () => {
      const emptyUserIdToken = jwt.sign(
        { userId: '', role: 'USER' },
        secret,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', `Bearer ${emptyUserIdToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 401 for a JWT with a whitespace-only userId claim', async () => {
      const whitespaceUserIdToken = jwt.sign(
        { userId: '   ', role: 'USER' },
        secret,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', `Bearer ${whitespaceUserIdToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 401 for an expired JWT', async () => {
      const expiredToken = jwt.sign(
        { userId: 'user-123', role: 'USER' },
        secret,
        { expiresIn: '-1s' }
      );

      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 401 when the JWT belongs to a deleted user', async () => {
      const deletedUserToken = jwt.sign(
        { userId: 'user-123', role: 'USER' },
        secret,
        { expiresIn: '1h' }
      );

      await testPrisma.user.delete({ where: { id: 'user-123' } });

      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', `Bearer ${deletedUserToken}`);

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('attaches userId and role to req.user and grants access for a valid active user JWT', async () => {
      const validToken = jwt.sign(
        { userId: 'user-123', role: 'USER' },
        secret,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/protected')
        .set('Authorization', `Bearer ${validToken}`);

      expect(response.status).toBe(200);
      expect(response.body.user).toEqual({
        userId: 'user-123',
        role: 'USER'
      });
    });
  });

  describe('authorize middleware', () => {
    it('returns HTTP 401 (not 403) for unauthenticated requests to an admin route', async () => {
      const response = await request(app).get('/test/admin');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns HTTP 403 when a USER attempts to access an admin-only route', async () => {
      const userToken = jwt.sign(
        { userId: 'user-123', role: 'USER' },
        secret,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/admin')
        .set('Authorization', `Bearer ${userToken}`);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: {
          code: 'FORBIDDEN',
          message: expect.any(String)
        }
      });
    });

    it('returns HTTP 403 when an ADMIN token belongs to a user downgraded to USER in the database', async () => {
      const staleAdminToken = jwt.sign(
        { userId: 'user-123', role: 'ADMIN' },
        secret,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/admin')
        .set('Authorization', `Bearer ${staleAdminToken}`);

      expect(response.status).toBe(403);
      expect(response.body).toEqual({
        error: {
          code: 'FORBIDDEN',
          message: expect.any(String)
        }
      });
    });

    it('grants access when an active ADMIN accesses an admin-only route', async () => {
      const adminToken = jwt.sign(
        { userId: 'admin-123', role: 'ADMIN' },
        secret,
        { expiresIn: '1h' }
      );

      const response = await request(app)
        .get('/test/admin')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(response.status).toBe(200);
      expect(response.body.user).toEqual({
        userId: 'admin-123',
        role: 'ADMIN'
      });
    });
  });
});
