import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app';
import { resetTestDatabase, testPrisma } from '../helpers/db';

describe('Authentication API (/api/auth)', () => {
  const app = createApp();

  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await testPrisma.$disconnect();
  });

  describe('POST /api/auth/register', () => {
    it('creates a user with HTTP 201, normalizes email, hashes password, and defaults role to USER', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Alice Johnson',
        email: '  Alice.Johnson@Example.COM  ',
        password: 'StrongPassword123!'
      });

      expect(response.status).toBe(201);
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: 'Alice Johnson',
        email: 'alice.johnson@example.com',
        role: 'USER'
      });
      expect(response.body.user.password).toBeUndefined();
      expect(response.body.user.passwordHash).toBeUndefined();

      const savedUser = await testPrisma.user.findUnique({
        where: { email: 'alice.johnson@example.com' }
      });

      expect(savedUser).not.toBeNull();
      expect(savedUser?.role).toBe('USER');
      expect(savedUser?.passwordHash).not.toBe('StrongPassword123!');
      expect(savedUser?.passwordHash.startsWith('$2')).toBe(true);
      expect(await bcrypt.compare('StrongPassword123!', savedUser!.passwordHash)).toBe(true);
    });

    it('rejects duplicate email registration (including case variants) with HTTP 409', async () => {
      await request(app).post('/api/auth/register').send({
        name: 'Alice',
        email: 'alice@example.com',
        password: 'StrongPassword123!'
      });

      const duplicateResponse = await request(app).post('/api/auth/register').send({
        name: 'Alice Duplicate',
        email: '  ALICE@Example.COM ',
        password: 'AnotherPassword123!'
      });

      expect(duplicateResponse.status).toBe(409);
      expect(duplicateResponse.body).toEqual({
        error: {
          code: 'CONFLICT',
          message: expect.any(String)
        }
      });
    });

    it('ignores role: "ADMIN" in registration payload and enforces USER role', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Mallory',
        email: 'mallory@example.com',
        password: 'StrongPassword123!',
        role: 'ADMIN'
      });

      expect(response.status).toBe(201);
      expect(response.body.user.role).toBe('USER');

      const savedUser = await testPrisma.user.findUnique({
        where: { email: 'mallory@example.com' }
      });
      expect(savedUser?.role).toBe('USER');
    });

    it('rejects invalid email and weak password with consistent 400 validation error', async () => {
      const response = await request(app).post('/api/auth/register').send({
        name: 'Bob',
        email: 'not-an-email',
        password: '123'
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: expect.any(String),
          details: expect.anything()
        }
      });
    });

    it('rejects missing required fields with 400 validation error', async () => {
      const response = await request(app).post('/api/auth/register').send({
        email: 'missing-fields@example.com'
      });

      expect(response.status).toBe(400);
      expect(response.body).toEqual({
        error: {
          code: 'VALIDATION_ERROR',
          message: expect.any(String),
          details: expect.anything()
        }
      });
    });

    it('handles concurrent duplicate registrations with one 201, one 409, and one DB record', async () => {
      const payloadA = {
        name: 'Concurrent User A',
        email: 'concurrent@example.com',
        password: 'StrongPassword123!'
      };
      const payloadB = {
        name: 'Concurrent User B',
        email: '  CONCURRENT@Example.COM ',
        password: 'StrongPassword123!'
      };

      const [resA, resB] = await Promise.all([
        request(app).post('/api/auth/register').send(payloadA),
        request(app).post('/api/auth/register').send(payloadB)
      ]);

      const statuses = [resA.status, resB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([201, 409]);

      const conflictResponse = resA.status === 409 ? resA : resB;
      expect(conflictResponse.body).toEqual({
        error: {
          code: 'CONFLICT',
          message: expect.any(String)
        }
      });

      const count = await testPrisma.user.count({
        where: { email: 'concurrent@example.com' }
      });
      expect(count).toBe(1);
    });
  });

  describe('POST /api/auth/login', () => {
    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('ValidPass123!', 10);
      await testPrisma.user.create({
        data: {
          name: 'Jane Doe',
          email: 'jane@example.com',
          passwordHash,
          role: 'USER'
        }
      });
    });

    it('returns HTTP 200 with a valid JWT and safe user info for valid credentials and normalized email', async () => {
      const response = await request(app).post('/api/auth/login').send({
        email: '  JANE@Example.COM  ',
        password: 'ValidPass123!'
      });

      expect(response.status).toBe(200);
      expect(typeof response.body.token).toBe('string');
      expect(response.body.user).toEqual({
        id: expect.any(String),
        name: 'Jane Doe',
        email: 'jane@example.com',
        role: 'USER'
      });
      expect(response.body.user.password).toBeUndefined();
      expect(response.body.user.passwordHash).toBeUndefined();

      const decoded = jwt.verify(response.body.token, process.env.JWT_SECRET!) as {
        userId: string;
        role: string;
      };
      expect(decoded.userId).toBe(response.body.user.id);
      expect(decoded.role).toBe('USER');
    });

    it('returns HTTP 401 with the same generic error for wrong password and unknown email', async () => {
      const wrongPasswordResponse = await request(app).post('/api/auth/login').send({
        email: 'jane@example.com',
        password: 'WrongPassword123!'
      });

      const unknownEmailResponse = await request(app).post('/api/auth/login').send({
        email: 'nobody@example.com',
        password: 'ValidPass123!'
      });

      expect(wrongPasswordResponse.status).toBe(401);
      expect(unknownEmailResponse.status).toBe(401);

      expect(wrongPasswordResponse.body).toEqual({
        error: {
          code: 'UNAUTHORIZED',
          message: expect.any(String)
        }
      });
      expect(unknownEmailResponse.body).toEqual(wrongPasswordResponse.body);
    });
  });
});
