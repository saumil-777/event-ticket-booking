import bcrypt from 'bcryptjs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { provisionAdmin } from '../../src/scripts/provisionAdmin';
import { resetTestDatabase, testPrisma } from '../helpers/db';

describe('provisionAdmin script', () => {
  beforeEach(async () => {
    await resetTestDatabase();
  });

  afterAll(async () => {
    await resetTestDatabase();
    await testPrisma.$disconnect();
  });

  it('fails clearly when ADMIN_EMAIL or ADMIN_PASSWORD is missing', async () => {
    await expect(
      provisionAdmin({ email: '', password: 'StrongAdminPassword123!' }, testPrisma)
    ).rejects.toThrow(/ADMIN_EMAIL/i);

    await expect(
      provisionAdmin({ email: 'admin@example.com', password: '' }, testPrisma)
    ).rejects.toThrow(/ADMIN_PASSWORD/i);
  });

  it('creates an ADMIN with normalized email, bcrypt-hashed password, and never logs secrets', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const password = 'StrongAdminPassword123!';

    const result = await provisionAdmin(
      { email: '  Admin.Owner@Example.COM  ', password, name: 'Platform Admin' },
      testPrisma
    );

    expect(result.created).toBe(true);

    const saved = await testPrisma.user.findUnique({
      where: { email: 'admin.owner@example.com' }
    });
    expect(saved).not.toBeNull();
    expect(saved?.role).toBe('ADMIN');
    expect(saved?.passwordHash).not.toBe(password);
    expect(saved?.passwordHash.startsWith('$2')).toBe(true);
    expect(await bcrypt.compare(password, saved!.passwordHash)).toBe(true);

    const loggedText = logSpy.mock.calls.flat().join(' ');
    expect(loggedText).not.toContain(password);
    expect(loggedText).not.toContain(saved!.passwordHash);
  });

  it('is idempotent and does not duplicate or overwrite an existing ADMIN', async () => {
    const firstPassword = 'FirstAdminPassword123!';
    const secondPassword = 'SecondAdminPassword123!';

    await provisionAdmin(
      { email: 'admin@example.com', password: firstPassword },
      testPrisma
    );

    const firstSaved = await testPrisma.user.findUnique({
      where: { email: 'admin@example.com' }
    });

    const secondResult = await provisionAdmin(
      { email: 'admin@example.com', password: secondPassword },
      testPrisma
    );

    expect(secondResult.created).toBe(false);

    const count = await testPrisma.user.count({
      where: { email: 'admin@example.com' }
    });
    expect(count).toBe(1);

    const afterSecond = await testPrisma.user.findUnique({
      where: { email: 'admin@example.com' }
    });
    expect(afterSecond?.passwordHash).toBe(firstSaved?.passwordHash);
  });

  it('refuses to silently promote an existing USER account to ADMIN', async () => {
    const userHash = await bcrypt.hash('UserPassword123!', 10);
    await testPrisma.user.create({
      data: {
        name: 'Regular User',
        email: 'user@example.com',
        passwordHash: userHash,
        role: 'USER'
      }
    });

    await expect(
      provisionAdmin({ email: 'user@example.com', password: 'AdminPassword123!' }, testPrisma)
    ).rejects.toThrow(/existing non-admin user/i);

    const unchanged = await testPrisma.user.findUnique({
      where: { email: 'user@example.com' }
    });
    expect(unchanged?.role).toBe('USER');
  });
});
