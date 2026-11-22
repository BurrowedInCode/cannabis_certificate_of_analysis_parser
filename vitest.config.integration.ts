import { config } from 'dotenv';
import { defineConfig } from 'vitest/config';

config({ path: '.env.test.local', quiet: true });

const testDatabaseUrl = process.env['TEST_DATABASE_URL'];
if (!testDatabaseUrl?.trim()) {
  throw new Error('TEST_DATABASE_URL must point to a dedicated test database');
}

const protocol = new URL(testDatabaseUrl).protocol;
if (protocol !== 'postgres:' && protocol !== 'postgresql:') {
  throw new Error('TEST_DATABASE_URL must be a PostgreSQL URL');
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.integration-spec.ts'],
    // Set before db.ts or the service is imported. Never use the development URL.
    env: { DATABASE_URL: testDatabaseUrl },
    fileParallelism: false,
    testTimeout: 15_000,
    hookTimeout: 15_000,
  },
});
