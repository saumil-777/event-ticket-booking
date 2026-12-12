import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { getJwtSecret } from '../config/env';
import { userRepository } from '../repositories/user.repository';
import { ForbiddenError, UnauthorizedError } from '../types/errors';

interface TokenPayload extends JwtPayload {
  userId?: unknown;
  role?: unknown;
}

function isValidRole(role: unknown): role is Role {
  return role === 'USER' || role === 'ADMIN';
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    next(new UnauthorizedError('Authentication required'));
    return;
  }

  let decoded: TokenPayload;
  try {
    decoded = jwt.verify(token, getJwtSecret()) as TokenPayload;
  } catch {
    next(new UnauthorizedError('Invalid or expired authentication token'));
    return;
  }

  if (
    typeof decoded.userId !== 'string' ||
    decoded.userId.trim().length === 0 ||
    !isValidRole(decoded.role)
  ) {
    next(new UnauthorizedError('Invalid authentication token'));
    return;
  }

  try {
    const user = await userRepository.findAuthById(decoded.userId);
    if (!user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    req.user = {
      userId: user.id,
      role: user.role
    };
    next();
  } catch (error) {
    next(error);
  }
}

export function authorize(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new ForbiddenError('Insufficient permissions'));
      return;
    }

    next();
  };
}
