import { Role, User } from '@prisma/client';
import { prisma } from '../config/prisma';

export interface CreateUserRecordInput {
  name: string;
  email: string;
  passwordHash: string;
  role: Role;
}

export interface AuthUserRecord {
  id: string;
  role: Role;
}

export class UserRepository {
  async findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { email }
    });
  }

  async findAuthById(id: string): Promise<AuthUserRecord | null> {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        role: true
      }
    });
  }

  async create(data: CreateUserRecordInput): Promise<User> {
    return prisma.user.create({
      data
    });
  }
}

export const userRepository = new UserRepository();
