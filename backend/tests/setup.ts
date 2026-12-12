import 'dotenv/config';

const testDbUrl = process.env.TEST_DATABASE_URL;
if (!testDbUrl) {
  throw new Error('TEST_DATABASE_URL must be set to run backend tests safely.');
}

if (!testDbUrl.includes('_test')) {
  throw new Error(`Refusing to run tests against non-test database: ${testDbUrl}`);
}

process.env.DATABASE_URL = testDbUrl;
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret-key';
process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1h';
