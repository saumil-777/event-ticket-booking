import bcrypt from 'bcryptjs';
import jwt, { SignOptions } from 'jsonwebtoken';
import { Role, User } from '@prisma/client';
import { getJwtExpiresIn, getJwtSecret } from '../config/env';
import { userRepository, UserRepository } from '../repositories/user.repository';
import { ConflictError, UnauthorizedError } from '../types/errors';
import { LoginInput, RegisterInput } from '../validators/auth.validator';

const BCRYPT_SALT_ROUNDS = 10;
const INVALID_CREDENTIALS_MESSAGE = 'Invalid email or password';

export interface SafeUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface AuthResult {
  token: string;
  user: SafeUser;
}

function toSafeUser(user: User): SafeUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role
  };
}

export class AuthService {
  constructor(private readonly users: UserRepository = userRepository) {}

  async register(input: RegisterInput): Promise<SafeUser> {
    const existing = await this.users.findByEmail(input.email);
    if (existing) {
      throw new ConflictError('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);
    const created = await this.users.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: 'USER'
    });

    return toSafeUser(created);
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const user = await this.users.findByEmail(input.email);
    if (!user) {
      throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
    }

    const isPasswordValid = await bcrypt.compare(input.password, user.passwordHash);
    if (!isPasswordValid) {
      throw new UnauthorizedError(INVALID_CREDENTIALS_MESSAGE);
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      getJwtSecret(),
      { expiresIn: getJwtExpiresIn() as SignOptions['expiresIn'] }
    );

    return {
      token,
      user: toSafeUser(user)
    };
  }
}

export const authService = new AuthService();
