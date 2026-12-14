import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env';

export const uploadDir = path.resolve(env.UPLOAD_DIR);
fs.mkdirSync(uploadDir, { recursive: true });

const SAFE_NAME = /^[A-Za-z0-9][A-Za-z0-9._-]{0,200}$/;
const key = crypto.createHmac('sha256', env.JWT_SECRET).update('file-urls').digest();

export const isSafeFileName = (name: string) => SAFE_NAME.test(name) && !name.includes('..');

function sign(name: string, exp: number) {
  return crypto.createHmac('sha256', key).update(`${name}:${exp}`).digest('base64url');
}

/**
 * Yüklenen dosyalar herkese açık değildir. API, kısa ömürlü imzalı URL döner;
 * böylece <img src> etiketleri token göndermeden çalışır.
 */
export function signedFileUrl(name: string, ttl = env.FILE_URL_TTL_SECONDS): string {
  // Aynı saat dilimindeki istekler aynı URL'yi alsın (tarayıcı önbelleği için)
  const exp = (Math.floor(Date.now() / 1000 / ttl) + 2) * ttl;
  return `/api/v1/files/${encodeURIComponent(name)}?exp=${exp}&sig=${sign(name, exp)}`;
}

export function verifyFileSignature(name: string, exp: string, sig: string): boolean {
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Date.now() / 1000) return false;
  const expected = Buffer.from(sign(name, expNum));
  const given = Buffer.from(sig);
  return expected.length === given.length && crypto.timingSafeEqual(expected, given);
}

export const signAll = (names: string[] | null | undefined) =>
  (names ?? []).map((n) => signedFileUrl(n));

export function removeFiles(names: string[]) {
  for (const n of names) {
    if (!isSafeFileName(n)) continue;
    fs.rm(path.join(uploadDir, n), { force: true }, () => {});
  }
}
