import { Router } from 'express';
import { z } from 'zod';
import { AuditAction } from '@prisma/client';
import { prisma, type Tx } from '../../lib/prisma';
import { audit, diff } from '../../lib/audit';
import { badRequest, conflict, notFound } from '../../lib/errors';
import { ctxOf, parseId } from '../../lib/http';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';

// Kategori ve lokasyon referans verileridir: sayıları az olduğu için sayfalama yerine
// tam liste döner (açılır menüler için). Bkz. AI_AJAN_YONERGELERI.md — belgelenmiş istisna.

export const categoriesRouter = Router();
export const locationsRouter = Router();

const name = z.string().trim().min(2, 'Ad en az 2 karakter olmalıdır.').max(120);
const categoryBody = z.object({
  name,
  parentId: z.number().int().positive().nullable().optional(),
});
const locationBody = z.object({ name });

/** Bir kategorinin kendi alt ağacına taşınmasını (döngü) engeller. */
async function assertValidParent(tx: Tx, id: number | null, parentId: number | null | undefined) {
  if (!parentId) return;
  let cursor: number | null = parentId;
  while (cursor) {
    if (cursor === id) throw badRequest('Kategori kendisinin alt kategorisi olamaz.');
    const parent: { parentId: number | null } | null = await tx.category.findFirst({
      where: { id: cursor, deletedAt: null },
      select: { parentId: true },
    });
    if (!parent) throw badRequest('Üst kategori bulunamadı.');
    cursor = parent.parentId;
  }
}

// ---------------- Kategoriler ----------------
doc({ method: 'get', path: '/categories', tag: 'Katalog', summary: 'Kategoriler (tam liste)' });
categoriesRouter.get('/', authorize('catalog:read'), async (_req, res) => {
  const data = await prisma.category.findMany({
    where: { deletedAt: null },
    orderBy: { name: 'asc' },
    include: { _count: { select: { assets: { where: { deletedAt: null } } } } },
  });
  res.json(data);
});

doc({
  method: 'post',
  path: '/categories',
  tag: 'Katalog',
  summary: 'Kategori ekle',
  body: categoryBody,
  status: 201,
});
categoriesRouter.post('/', authorize('catalog:write'), async (req, res) => {
  const input = categoryBody.parse(req.body);
  const ctx = ctxOf(req);
  const created = await prisma.$transaction(async (tx) => {
    await assertValidParent(tx, null, input.parentId);
    const c = await tx.category.create({ data: input });
    await audit(tx, ctx, {
      entityType: 'Category',
      entityId: c.id,
      action: AuditAction.CREATE,
      after: c,
    });
    return c;
  });
  res.status(201).json(created);
});

doc({
  method: 'put',
  path: '/categories/:id',
  tag: 'Katalog',
  summary: 'Kategori güncelle',
  body: categoryBody.partial(),
});
categoriesRouter.put('/:id', authorize('catalog:write'), async (req, res) => {
  const id = parseId(req);
  const input = categoryBody.partial().parse(req.body);
  const ctx = ctxOf(req);
  const updated = await prisma.$transaction(async (tx) => {
    const before = await tx.category.findFirst({ where: { id, deletedAt: null } });
    if (!before) throw notFound('Kategori bulunamadı.');
    await assertValidParent(tx, id, input.parentId);
    const after = await tx.category.update({ where: { id }, data: input });
    const d = diff(before, after);
    await audit(tx, ctx, {
      entityType: 'Category',
      entityId: id,
      action: AuditAction.UPDATE,
      ...d,
    });
    return after;
  });
  res.json(updated);
});

doc({ method: 'delete', path: '/categories/:id', tag: 'Katalog', summary: 'Kategori sil' });
categoriesRouter.delete('/:id', authorize('catalog:write'), async (req, res) => {
  const id = parseId(req);
  const ctx = ctxOf(req);
  await prisma.$transaction(async (tx) => {
    const c = await tx.category.findFirst({ where: { id, deletedAt: null } });
    if (!c) throw notFound('Kategori bulunamadı.');
    const [assets, children] = await Promise.all([
      tx.asset.count({ where: { categoryId: id, deletedAt: null } }),
      tx.category.count({ where: { parentId: id, deletedAt: null } }),
    ]);
    if (assets) throw conflict(`Bu kategoride ${assets} cihaz var; önce cihazları taşıyın.`);
    if (children)
      throw conflict('Bu kategorinin alt kategorileri var; önce onları silin veya taşıyın.');
    await tx.category.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, ctx, {
      entityType: 'Category',
      entityId: id,
      action: AuditAction.DELETE,
      before: c,
    });
  });
  res.json({ message: 'Kategori silindi.' });
});

// ---------------- Lokasyonlar ----------------
doc({ method: 'get', path: '/locations', tag: 'Katalog', summary: 'Lokasyonlar (tam liste)' });
locationsRouter.get('/', authorize('catalog:read'), async (_req, res) => {
  const data = await prisma.location.findMany({
    where: { deletedAt: null },
    orderBy: { name: 'asc' },
    include: { _count: { select: { assets: { where: { deletedAt: null } } } } },
  });
  res.json(data);
});

doc({
  method: 'post',
  path: '/locations',
  tag: 'Katalog',
  summary: 'Lokasyon ekle',
  body: locationBody,
  status: 201,
});
locationsRouter.post('/', authorize('catalog:write'), async (req, res) => {
  const input = locationBody.parse(req.body);
  const ctx = ctxOf(req);
  const created = await prisma.$transaction(async (tx) => {
    const l = await tx.location.create({ data: input });
    await audit(tx, ctx, {
      entityType: 'Location',
      entityId: l.id,
      action: AuditAction.CREATE,
      after: l,
    });
    return l;
  });
  res.status(201).json(created);
});

doc({
  method: 'put',
  path: '/locations/:id',
  tag: 'Katalog',
  summary: 'Lokasyon güncelle',
  body: locationBody,
});
locationsRouter.put('/:id', authorize('catalog:write'), async (req, res) => {
  const id = parseId(req);
  const input = locationBody.parse(req.body);
  const ctx = ctxOf(req);
  const updated = await prisma.$transaction(async (tx) => {
    const before = await tx.location.findFirst({ where: { id, deletedAt: null } });
    if (!before) throw notFound('Lokasyon bulunamadı.');
    const after = await tx.location.update({ where: { id }, data: input });
    await audit(tx, ctx, {
      entityType: 'Location',
      entityId: id,
      action: AuditAction.UPDATE,
      ...diff(before, after),
    });
    return after;
  });
  res.json(updated);
});

doc({ method: 'delete', path: '/locations/:id', tag: 'Katalog', summary: 'Lokasyon sil' });
locationsRouter.delete('/:id', authorize('catalog:write'), async (req, res) => {
  const id = parseId(req);
  const ctx = ctxOf(req);
  await prisma.$transaction(async (tx) => {
    const l = await tx.location.findFirst({ where: { id, deletedAt: null } });
    if (!l) throw notFound('Lokasyon bulunamadı.');
    const assets = await tx.asset.count({ where: { locationId: id, deletedAt: null } });
    if (assets) throw conflict(`Bu lokasyonda ${assets} cihaz var; önce cihazları taşıyın.`);
    await tx.location.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, ctx, {
      entityType: 'Location',
      entityId: id,
      action: AuditAction.DELETE,
      before: l,
    });
  });
  res.json({ message: 'Lokasyon silindi.' });
});
