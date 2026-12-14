import type { Request } from 'express';
import { z } from 'zod';
import { badRequest } from './errors';

/** Sayfalama standardı: ?page=1&pageSize=20&sort=createdAt&order=desc */
export const paginationQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  order: z.enum(['asc', 'desc']).default('desc'),
});

export type Paginated<T> = { data: T[]; total: number; page: number; pageSize: number };

export const paginate = (page: number, pageSize: number) => ({
  skip: (page - 1) * pageSize,
  take: pageSize,
});

export const idParam = z.object({ id: z.coerce.number().int().positive() });

export function parseId(req: Request, name = 'id'): number {
  const n = Number(req.params[name]);
  if (!Number.isInteger(n) || n <= 0) throw badRequest('Geçersiz kimlik (id).');
  return n;
}

/** Boş string'i undefined yapar (form-data alanları için) */
export const emptyToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);

/** İsteği yapan kişinin bilgisi — servis katmanına taşınır */
export type Ctx = { actorId: number; role: import('@prisma/client').Role; ip?: string };

export function ctxOf(req: Request): Ctx {
  if (!req.user) throw new Error('ctxOf: kimlik doğrulanmamış istek');
  return { actorId: req.user.id, role: req.user.role, ip: req.ip };
}
