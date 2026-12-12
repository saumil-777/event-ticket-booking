import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import { testPrisma } from './db';

export async function createTestUserWithToken(options?: {
  name?: string;
  email?: string;
  role?: Role;
}) {
  const role = options?.role ?? 'USER';
  const email = options?.email ?? `${role.toLowerCase()}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`;
  const passwordHash = await bcrypt.hash('TestPassword123!', 10);

  const user = await testPrisma.user.create({
    data: {
      name: options?.name ?? `Test ${role}`,
      email,
      passwordHash,
      role
    }
  });

  const token = jwt.sign(
    { userId: user.id, role: user.role },
    process.env.JWT_SECRET!,
    { expiresIn: '1h' }
  );

  return { user, token };
}
