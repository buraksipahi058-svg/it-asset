import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';
import { AppError } from '../lib/errors';
import { logger } from '../lib/logger';
import { removeFiles } from '../lib/files';
import path from 'node:path';

const fieldLabels: Record<string, string> = {
  email: 'E-posta',
  serialNumber: 'Seri numarası',
  documentNo: 'Belge numarası',
  assetTag: 'Demirbaş etiketi',
};

export function notFoundHandler(_req: Request, res: Response) {
  res.status(404).json({ error: 'İstenen adres bulunamadı.' });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  // Hatalı istekte yüklenmiş dosyaları diskte bırakma
  const files = req.files as Express.Multer.File[] | undefined;
  if (Array.isArray(files) && files.length)
    removeFiles(files.map((f) => path.basename(f.filename)));

  if (err instanceof AppError) {
    return res.status(err.status).json({ error: err.message, details: err.details });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Gönderilen veriler geçersiz.',
      details: err.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
    });
  }
  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Dosya boyutu sınırı aşıldı.'
        : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE'
          ? 'Çok fazla veya beklenmeyen dosya gönderildi.'
          : 'Dosya yüklenemedi.';
    return res.status(400).json({ error: msg });
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = String((err.meta?.target as string[] | string | undefined) ?? '');
      const field = Object.keys(fieldLabels).find((f) => target.includes(f));
      return res
        .status(409)
        .json({ error: `${field ? fieldLabels[field] : 'Bu değer'} zaten kullanımda.` });
    }
    if (err.code === 'P2025') return res.status(404).json({ error: 'Kayıt bulunamadı.' });
    if (err.code === 'P2003') return res.status(400).json({ error: 'İlişkili kayıt bulunamadı.' });
  }
  if (err instanceof SyntaxError && 'body' in err) {
    return res.status(400).json({ error: 'İstek gövdesi geçerli JSON değil.' });
  }

  logger.error({ err, reqId: req.id }, 'Beklenmeyen hata');
  res.status(500).json({ error: 'Beklenmeyen bir hata oluştu. Lütfen tekrar deneyin.' });
}
