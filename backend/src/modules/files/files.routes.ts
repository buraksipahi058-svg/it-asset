import { Router } from 'express';
import { isSafeFileName, uploadDir, verifyFileSignature } from '../../lib/files';
import { forbidden, notFound } from '../../lib/errors';

/** Yüklenen dosyalar yalnızca geçerli imzalı URL ile servis edilir. */
export const filesRouter = Router();

filesRouter.get('/:name', (req, res, next) => {
  const name = String(req.params.name);
  if (!isSafeFileName(name)) return next(notFound('Dosya bulunamadı.'));
  if (!verifyFileSignature(name, String(req.query.exp ?? ''), String(req.query.sig ?? ''))) {
    return next(forbidden('Dosya bağlantısının süresi dolmuş. Sayfayı yenileyin.'));
  }
  res.set('Cache-Control', 'private, max-age=3600');
  res.sendFile(name, { root: uploadDir, dotfiles: 'deny' }, (err) => {
    if (err) next(notFound('Dosya bulunamadı.'));
  });
});
