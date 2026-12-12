import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const BCRYPT_SALT_ROUNDS = 10;

export interface ProvisionAdminInput {
  email?: string;
  password?: string;
  name?: string;
}

export interface ProvisionAdminResult {
  created: boolean;
  email: string;
}

export async function provisionAdmin(
  input: ProvisionAdminInput,
  prismaClient: PrismaClient
): Promise<ProvisionAdminResult> {
  const email = input.email?.trim().toLowerCase() ?? '';
  const password = input.password ?? '';
  const name = input.name?.trim() || 'System Admin';

  if (!email) {
    throw new Error('ADMIN_EMAIL environment variable is required');
  }

  if (!password || password.length < 8) {
    throw new Error('ADMIN_PASSWORD environment variable is required (minimum 8 characters)');
  }

  const existing = await prismaClient.user.findUnique({
    where: { email }
  });

  if (existing) {
    if (existing.role !== 'ADMIN') {
      throw new Error('Cannot provision admin: an existing non-admin user already uses this email');
    }
    return { created: false, email: existing.email };
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
  const created = await prismaClient.user.create({
    data: {
      name,
      email,
      passwordHash,
      role: 'ADMIN'
    }
  });

  return { created: true, email: created.email };
}

async function runCli(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const result = await provisionAdmin(
      {
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        name: process.env.ADMIN_NAME
      },
      prisma
    );

    if (result.created) {
      console.log(`Admin account created for ${result.email}`);
    } else {
      console.log(`Admin account already exists for ${result.email}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  runCli().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : 'Admin provisioning failed';
    console.error(message);
    process.exit(1);
  });
}
