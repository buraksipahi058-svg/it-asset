import 'dotenv/config';
import { z } from 'zod';

const csv = z.string().transform((v) =>
  v
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
);

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL zorunludur'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET en az 32 karakter olmalıdır'),
  JWT_EXPIRES_IN: z.string().default('8h'),
  CORS_ORIGINS: csv.default(['http://localhost:5173']),
  TRUST_PROXY: z.coerce.number().int().min(0).default(0),
  UPLOAD_DIR: z.string().default('uploads'),
  MAX_UPLOAD_MB: z.coerce.number().positive().default(5),
  FILE_URL_TTL_SECONDS: z.coerce.number().int().positive().default(3600),
  /** QR kodların açacağı frontend adresi */
  PUBLIC_APP_URL: z.string().url().default('http://localhost:5173'),
  /** Chromium sandbox'ı kapatmak yalnızca zorunlu ortamlarda (bazı konteynerler) */
  PDF_NO_SANDBOX: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  LOGIN_RATE_LIMIT: z.coerce.number().int().positive().default(10),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Eksik/yanlış ayarla uygulamayı başlatmak yerine açıkça dur.
  console.error('Ortam değişkenleri geçersiz:');
  for (const issue of parsed.error.issues) {
    console.error(`  - ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
export const isTest = env.NODE_ENV === 'test';
