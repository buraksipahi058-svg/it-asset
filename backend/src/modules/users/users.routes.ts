import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { AuditAction, Prisma, Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { audit, diff } from '../../lib/audit';
import { conflict, badRequest, notFound } from '../../lib/errors';
import { ctxOf, paginate, paginationQuery, parseId } from '../../lib/http';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';
import { userPublicSelect } from './user.select';

export const usersRouter = Router();

const password = z
  .string()
  .min(8, 'Şifre en az 8 karakter olmalıdır.')
  .max(128, 'Şifre en fazla 128 karakter olabilir.');

const createBody = z.object({
  name: z.string().trim().min(2, 'Ad soyad en az 2 karakter olmalıdır.').max(120),
  email: z.string().trim().toLowerCase().email('Geçerli bir e-posta girin.'),
  password,
  role: z.enum(Role).default(Role.EMPLOYEE),
  department: z.string().trim().max(120).optional().nullable(),
});
const updateBody = createBody.partial().extend({ isActive: z.boolean().optional() });

const listQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  role: z.enum(Role).optional(),
  isActive: z.enum(['true', 'false']).optional(),
  sort: z.enum(['name', 'email', 'createdAt', 'role']).default('name'),
  order: z.enum(['asc', 'desc']).default('asc'),
  pageSize: z.coerce.number().int().min(1).max(500).default(20),
});

doc({
  method: 'get',
  path: '/users',
  tag: 'Kullanıcılar',
  summary: 'Kullanıcı listesi',
  query: listQuery,
});
usersRouter.get('/', authorize('users:read'), async (req, res) => {
  const q = listQuery.parse(req.query);
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(q.role && { role: q.role }),
    ...(q.isActive && { isActive: q.isActive === 'true' }),
    ...(q.q && {
      OR: [
        { name: { contains: q.q, mode: 'insensitive' } },
        { email: { contains: q.q, mode: 'insensitive' } },
        { department: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };
  const [data, total] = await prisma.$transaction([
    prisma.user.findMany({
      where,
      select: userPublicSelect,
      orderBy: { [q.sort]: q.order },
      ...paginate(q.page, q.pageSize),
    }),
    prisma.user.count({ where }),
  ]);
  res.json({ data, total, page: q.page, pageSize: q.pageSize });
});

doc({ method: 'get', path: '/users/:id', tag: 'Kullanıcılar', summary: 'Kullanıcı detayı' });
usersRouter.get('/:id', authorize('users:read'), async (req, res) => {
  const user = await prisma.user.findFirst({
    where: { id: parseId(req), deletedAt: null },
    select: {
      ...userPublicSelect,
      assignedAssets: {
        where: { deletedAt: null },
        select: { id: true, assetTag: true, name: true, serialNumber: true, status: true },
      },
    },
  });
  if (!user) throw notFound('Kullanıcı bulunamadı.');
  res.json(user);
});

doc({
  method: 'post',
  path: '/users',
  tag: 'Kullanıcılar',
  summary: 'Kullanıcı oluştur',
  body: createBody,
  status: 201,
});
usersRouter.post('/', authorize('users:write'), async (req, res) => {
  const input = createBody.parse(req.body);
  const ctx = ctxOf(req);
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { ...input, password: await bcrypt.hash(input.password, 12) },
      select: userPublicSelect,
    });
    await audit(tx, ctx, {
      entityType: 'User',
      entityId: created.id,
      action: AuditAction.CREATE,
      after: created,
    });
    return created;
  });
  res.status(201).json(user);
});

doc({
  method: 'put',
  path: '/users/:id',
  tag: 'Kullanıcılar',
  summary: 'Kullanıcı güncelle',
  body: updateBody,
});
usersRouter.put('/:id', authorize('users:write'), async (req, res) => {
  const id = parseId(req);
  const input = updateBody.parse(req.body);
  const ctx = ctxOf(req);

  if (
    id === ctx.actorId &&
    (input.isActive === false || (input.role && input.role !== Role.ADMIN))
  ) {
    throw badRequest('Kendi hesabınızı pasifleştiremez veya admin yetkinizi kaldıramazsınız.');
  }

  const user = await prisma.$transaction(async (tx) => {
    const before = await tx.user.findFirst({
      where: { id, deletedAt: null },
      select: userPublicSelect,
    });
    if (!before) throw notFound('Kullanıcı bulunamadı.');
    const { password: pw, ...rest } = input;
    const updated = await tx.user.update({
      where: { id },
      data: { ...rest, ...(pw && { password: await bcrypt.hash(pw, 12) }) },
      select: userPublicSelect,
    });
    const d = diff(before, updated);
    await audit(tx, ctx, {
      entityType: 'User',
      entityId: id,
      action: AuditAction.UPDATE,
      before: d.before,
      after: { ...d.after, ...(pw && { passwordChanged: true }) },
    });
    return updated;
  });
  res.json(user);
});

doc({
  method: 'delete',
  path: '/users/:id',
  tag: 'Kullanıcılar',
  summary: 'Kullanıcıyı sil (soft delete)',
});
usersRouter.delete('/:id', authorize('users:write'), async (req, res) => {
  const id = parseId(req);
  const ctx = ctxOf(req);
  if (id === ctx.actorId) throw badRequest('Kendi hesabınızı silemezsiniz.');

  await prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirst({ where: { id, deletedAt: null } });
    if (!user) throw notFound('Kullanıcı bulunamadı.');
    const open = await tx.assetAssignment.count({ where: { userId: id, returnedAt: null } });
    if (open > 0)
      throw conflict(`Kullanıcının üzerinde ${open} zimmetli cihaz var. Önce iade alın.`);
    await tx.user.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await audit(tx, ctx, { entityType: 'User', entityId: id, action: AuditAction.DELETE });
  });
  res.json({ message: 'Kullanıcı silindi.' });
});
