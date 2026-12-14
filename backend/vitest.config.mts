import { defineConfig } from 'vitest/config';

const testDbUrl =
  process.env.TEST_DATABASE_URL ??
  'postgresql://itasset:itasset@localhost:5432/itasset_test?schema=public';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: ['tests/setup/global-setup.ts'],
    fileParallelism: false, // testler aynı veritabanını paylaşır
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
      JWT_SECRET: 'test-secret-test-secret-test-secret-1234',
      UPLOAD_DIR: 'tests/.uploads',
      LOG_LEVEL: 'silent',
      PDF_NO_SANDBOX: process.env.PDF_NO_SANDBOX ?? 'false',
    },
  },
});
