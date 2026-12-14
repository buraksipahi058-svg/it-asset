import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { forbidden, unauthorized } from '../lib/errors';
import { can, type Permission } from '../lib/permissions';

const payloadSchema = z.object({ sub: z.string(), role: z.string() });

export function signToken(user: { id: number; role: string }) {
  return jwt.sign({ sub: String(user.id), role: user.role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

/**
 * Token'ı doğrular ve kullanıcıyı veritabanından yeniden okur:
 * pasif/silinmiş kullanıcının token'ı anında geçersiz olur, rol değişikliği hemen yansır.
 */
export async function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return next(unauthorized());

  let payload: z.infer<typeof payloadSchema>;
  try {
    payload = payloadSchema.parse(
      jwt.verify(header.slice(7), env.JWT_SECRET, { algorithms: ['HS256'] })
    );
  } catch {
    return next(
      unauthorized('Oturumunuzun süresi dolmuş veya geçersiz. Lütfen tekrar giriş yapın.')
    );
  }

  const user = await prisma.user.findFirst({
    where: { id: Number(payload.sub), isActive: true, deletedAt: null },
    select: { id: true, role: true, name: true, email: true },
  });
  if (!user) return next(unauthorized('Hesabınız bulunamadı veya pasif durumda.'));

  req.user = user;
  next();
}

export const authorize =
  (...perms: Permission[]) =>
  (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(unauthorized());
    if (!perms.every((p) => can(req.user!.role, p))) return next(forbidden());
    next();
  };
