import express from 'express';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { errorHandler } from '../../src/middleware/errorHandler';

describe('errorHandler Prisma error mapping', () => {
  it('maps Prisma P2002 unique constraint violation to HTTP 409 CONFLICT', async () => {
    const app = express();

    app.get('/test/p2002', (_req, _res, next) => {
      const prismaError = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed on the fields: (`email`)',
        {
          code: 'P2002',
          clientVersion: '6.19.3',
          meta: { target: ['email'] }
        }
      );
      next(prismaError);
    });

    app.use(errorHandler);

    const response = await request(app).get('/test/p2002');

    expect(response.status).toBe(409);
    expect(response.body).toEqual({
      error: {
        code: 'CONFLICT',
        message: expect.any(String)
      }
    });
  });
});
