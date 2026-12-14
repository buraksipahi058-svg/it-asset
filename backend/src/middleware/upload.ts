import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { env } from '../config/env';
import { badRequest } from '../lib/errors';
import { uploadDir } from '../lib/files';

const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_FILES = 5;

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    // Orijinal dosya adı hiç kullanılmaz; uzantı MIME tipinden gelir.
    filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${IMAGE_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: env.MAX_UPLOAD_MB * 1024 * 1024, files: MAX_FILES },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_TYPES[file.mimetype]) cb(null, true);
    else cb(badRequest('Yalnızca JPG, PNG veya WEBP fotoğraf yüklenebilir.'));
  },
});

/** Dosyanın ilk baytlarına bakarak gerçekten resim olduğunu doğrular (MIME taklidine karşı). */
async function looksLikeImage(file: string): Promise<boolean> {
  const fh = await fs.open(file, 'r');
  try {
    const buf = Buffer.alloc(12);
    await fh.read(buf, 0, 12, 0);
    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng = buf
      .subarray(0, 8)
      .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isWebp =
      buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
    return isJpeg || isPng || isWebp;
  } finally {
    await fh.close();
  }
}

/** field adında en fazla 5 fotoğraf kabul eder; içerik doğrulaması yapar. */
export function uploadImages(field: string) {
  const handler = imageUpload.array(field, MAX_FILES);
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, async (err?: unknown) => {
      if (err) return next(err);
      const files = (req.files as Express.Multer.File[] | undefined) ?? [];
      try {
        for (const f of files) {
          if (!(await looksLikeImage(f.path))) {
            await Promise.all(files.map((x) => fs.rm(x.path, { force: true })));
            return next(badRequest('Yüklenen dosya geçerli bir resim değil.'));
          }
        }
        next();
      } catch (e) {
        next(e);
      }
    });
  };
}

export const uploadedNames = (req: Request) =>
  ((req.files as Express.Multer.File[] | undefined) ?? []).map((f) => path.basename(f.filename));

/** Excel/CSV içe aktarma için bellekte tutulan tek dosya */
export const spreadsheetUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ok = /\.(xlsx|csv)$/i.test(file.originalname);
    if (ok) cb(null, true);
    else cb(badRequest('Yalnızca .xlsx veya .csv dosyası yüklenebilir.'));
  },
}).single('file');
