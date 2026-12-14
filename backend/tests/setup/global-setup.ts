import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { Client } from 'pg';

/** Test veritabanını oluşturur (yoksa) ve migration'ları uygular. */
export default async function setup() {
  const url = new URL(
    process.env.TEST_DATABASE_URL ??
      'postgresql://itasset:itasset@localhost:5432/itasset_test?schema=public'
  );
  const dbName = url.pathname.slice(1);
  if (!dbName.includes('test')) {
    throw new Error(`Güvenlik: test veritabanı adı "test" içermeli (şu an: ${dbName})`);
  }

  const admin = new URL(url);
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
  if (exists.rowCount === 0) await client.query(`CREATE DATABASE "${dbName}"`);
  await client.end();

  execSync('npx prisma migrate deploy', {
    env: { ...process.env, DATABASE_URL: url.toString() },
    stdio: 'pipe',
  });

  return () => fs.rmSync('tests/.uploads', { recursive: true, force: true });
}
