import { Router } from 'express';
import { z } from 'zod';
import { AuditAction, ItemType, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { audit } from '../../lib/audit';
import { badRequest, conflict, notFound } from '../../lib/errors';
import {
  ctxOf,
  emptyToUndefined,
  paginate,
  paginationQuery,
  parseId,
  type Ctx,
} from '../../lib/http';
import { escapeHtml, formatDateTr } from '../../lib/html';
import { htmlToPdf, pdfBaseStyle } from '../../lib/pdf';
import { seesAll } from '../../lib/permissions';
import { nextDocumentNo } from '../../lib/sequence';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';
import {
  assignAssetTx,
  closeDocumentIfComplete,
  returnAssetTx,
} from '../assignments/assignment.service';
import { itemTypeLabel } from '../assignments/labels';
import { userBriefSelect } from '../users/user.select';

/** Kullanıcı bazlı zimmet belgeleri (bir kişiye teslim edilen kalemlerin tek tutanakta toplanması) */
export const documentsRouter = Router();

const optionalText = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional().nullable());

const createBody = z.object({
  userId: z.coerce.number().int().positive('Kullanıcı seçin.'),
  documentNo: optionalText(50).describe('Boş bırakılırsa otomatik: ZIM-YYYY-NNNN'),
  department: optionalText(120),
  deliveryDate: z.preprocess(emptyToUndefined, z.coerce.date().optional()),
  notes: optionalText(2000),
});

const itemBody = z
  .object({
    itemType: z.enum(ItemType, { message: 'Geçersiz kalem tipi.' }),
    /** Envanterdeki bir cihaz seçilirse cihaz gerçekten zimmetlenir */
    assetId: z.coerce.number().int().positive().optional().nullable(),
    brandModel: optionalText(150),
    serialNumber: optionalText(100),
    imei: optionalText(30),
    phoneNumber: optionalText(30),
    description: optionalText(1000),
    purchaseDate: z.preprocess(emptyToUndefined, z.coerce.date().optional().nullable()),
    warrantyStatus: optionalText(100),
  })
  .refine((v) => v.assetId || v.brandModel || v.serialNumber || v.description, {
    message: 'Envanterden bir cihaz seçin veya en az marka/model, seri no ya da açıklama girin.',
  });

const listQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  userId: z.coerce.number().int().positive().optional(),
  state: z.enum(['open', 'closed']).optional(),
});

const detailInclude = {
  user: { select: userBriefSelect },
  createdBy: { select: { id: true, name: true } },
  items: {
    orderBy: { id: 'asc' },
    include: {
      asset: { select: { id: true, assetTag: true, name: true, serialNumber: true, status: true } },
    },
  },
} satisfies Prisma.UserAssignmentDocumentInclude;

function scope(ctx: Ctx): Prisma.UserAssignmentDocumentWhereInput {
  return seesAll(ctx.role) ? {} : { userId: ctx.actorId };
}

async function findDocument(id: number, ctx: Ctx) {
  const d = await prisma.userAssignmentDocument.findFirst({
    where: { id, deletedAt: null, ...scope(ctx) },
    include: detailInclude,
  });
  if (!d) throw notFound('Zimmet belgesi bulunamadı.');
  return d;
}

doc({
  method: 'get',
  path: '/user-assignments',
  tag: 'Zimmet Belgeleri',
  summary: 'Belge listesi',
  query: listQuery,
});
documentsRouter.get('/', authorize('documents:read'), async (req, res) => {
  const q = listQuery.parse(req.query);
  const ctx = ctxOf(req);
  const where: Prisma.UserAssignmentDocumentWhereInput = {
    deletedAt: null,
    ...scope(ctx),
    ...(q.userId && seesAll(ctx.role) && { userId: q.userId }),
    ...(q.state === 'open' && { returnDate: null }),
    ...(q.state === 'closed' && { returnDate: { not: null } }),
    ...(q.q && {
      OR: [
        { documentNo: { contains: q.q, mode: 'insensitive' } },
        { user: { name: { contains: q.q, mode: 'insensitive' } } },
        { department: { contains: q.q, mode: 'insensitive' } },
      ],
    }),
  };
  const [data, total] = await prisma.$transaction([
    prisma.userAssignmentDocument.findMany({
      where,
      include: { user: { select: userBriefSelect }, _count: { select: { items: true } } },
      orderBy: { createdAt: q.order },
      ...paginate(q.page, q.pageSize),
    }),
    prisma.userAssignmentDocument.count({ where }),
  ]);
  res.json({ data, total, page: q.page, pageSize: q.pageSize });
});

doc({
  method: 'get',
  path: '/user-assignments/:id',
  tag: 'Zimmet Belgeleri',
  summary: 'Belge detayı',
});
documentsRouter.get('/:id', authorize('documents:read'), async (req, res) => {
  res.json(await findDocument(parseId(req), ctxOf(req)));
});

doc({
  method: 'post',
  path: '/user-assignments',
  tag: 'Zimmet Belgeleri',
  summary: 'Belge oluştur',
  body: createBody,
  status: 201,
});
documentsRouter.post('/', authorize('documents:write'), async (req, res) => {
  const input = createBody.parse(req.body);
  const ctx = ctxOf(req);
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: { id: input.userId, deletedAt: null, isActive: true },
    });
    if (!user) throw badRequest('Seçilen kullanıcı bulunamadı veya pasif.');
    const d = await tx.userAssignmentDocument.create({
      data: {
        userId: user.id,
        createdById: ctx.actorId,
        documentNo: input.documentNo || (await nextDocumentNo(tx, input.deliveryDate)),
        department: input.department ?? user.department,
        deliveryDate: input.deliveryDate ?? new Date(),
        notes: input.notes,
      },
      include: detailInclude,
    });
    await audit(tx, ctx, {
      entityType: 'UserAssignmentDocument',
      entityId: d.id,
      action: AuditAction.CREATE,
      after: { documentNo: d.documentNo, userId: d.userId },
    });
    return d;
  });
  res.status(201).json(created);
});

doc({
  method: 'delete',
  path: '/user-assignments/:id',
  tag: 'Zimmet Belgeleri',
  summary: 'Belgeyi sil (yalnızca açık kalemi yoksa)',
});
documentsRouter.delete('/:id', authorize('documents:write'), async (req, res) => {
  const id = parseId(req);
  const ctx = ctxOf(req);
  await prisma.$transaction(async (tx) => {
    const d = await tx.userAssignmentDocument.findFirst({ where: { id, deletedAt: null } });
    if (!d) throw notFound('Zimmet belgesi bulunamadı.');
    const open = await tx.userAssignmentItem.count({
      where: { assignmentDocumentId: id, returnedAt: null },
    });
    if (open) throw conflict(`Belgede iade edilmemiş ${open} kalem var. Önce iade alın.`);
    await tx.userAssignmentDocument.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, ctx, {
      entityType: 'UserAssignmentDocument',
      entityId: id,
      action: AuditAction.DELETE,
      before: { documentNo: d.documentNo },
    });
  });
  res.json({ message: 'Zimmet belgesi silindi.' });
});

doc({
  method: 'post',
  path: '/user-assignments/:id/items',
  tag: 'Zimmet Belgeleri',
  summary: 'Belgeye kalem ekle',
  body: itemBody,
  status: 201,
});
documentsRouter.post('/:id/items', authorize('documents:write'), async (req, res) => {
  const id = parseId(req);
  const input = itemBody.parse(req.body);
  const ctx = ctxOf(req);

  const item = await prisma.$transaction(async (tx) => {
    const d = await tx.userAssignmentDocument.findFirst({ where: { id, deletedAt: null } });
    if (!d) throw notFound('Zimmet belgesi bulunamadı.');
    if (d.returnDate)
      throw conflict('Bu belge kapatılmış. Yeni teslimat için yeni belge oluşturun.');

    const { assetId, ...fields } = input;
    let link: { assetId: number; assetAssignmentId: number } | undefined;
    if (assetId) {
      // Envanterdeki cihaz: gerçek zimmet kaydı oluşturulur (tek kaynak)
      const assignment = await assignAssetTx(tx, ctx, {
        assetId,
        userId: d.userId,
        notes: `Belge ${d.documentNo}`,
      });
      const asset = await tx.asset.findUniqueOrThrow({ where: { id: assetId } });
      fields.brandModel ??= `${asset.brand} ${asset.model}`;
      fields.serialNumber ??= asset.serialNumber;
      fields.purchaseDate ??= asset.purchaseDate;
      link = { assetId, assetAssignmentId: assignment.id };
    }

    const created = await tx.userAssignmentItem.create({
      data: { assignmentDocumentId: id, ...fields, ...link },
      include: {
        asset: {
          select: { id: true, assetTag: true, name: true, serialNumber: true, status: true },
        },
      },
    });
    await audit(tx, ctx, {
      entityType: 'UserAssignmentDocument',
      entityId: id,
      action: AuditAction.UPDATE,
      after: { addedItem: created.id, itemType: created.itemType, assetId: created.assetId },
    });
    return created;
  });
  res.status(201).json(item);
});

doc({
  method: 'post',
  path: '/user-assignments/items/:itemId/return',
  tag: 'Zimmet Belgeleri',
  summary: 'Kalemi iade al',
});
documentsRouter.post('/items/:itemId/return', authorize('documents:write'), async (req, res) => {
  const itemId = parseId(req, 'itemId');
  const ctx = ctxOf(req);
  const item = await prisma.$transaction(async (tx) => {
    const it = await tx.userAssignmentItem.findFirst({
      where: { id: itemId, document: { deletedAt: null } },
    });
    if (!it) throw notFound('Kalem bulunamadı.');
    if (it.returnedAt) throw conflict('Bu kalem zaten iade edilmiş.');

    if (it.assetId && it.assetAssignmentId) {
      // Cihaz iadesi kalemi ve gerekirse belgeyi de kapatır
      await returnAssetTx(tx, ctx, { assetId: it.assetId, notes: 'Belge üzerinden iade' });
    } else {
      const now = new Date();
      await tx.userAssignmentItem.update({ where: { id: itemId }, data: { returnedAt: now } });
      await closeDocumentIfComplete(tx, it.assignmentDocumentId, now);
      await audit(tx, ctx, {
        entityType: 'UserAssignmentDocument',
        entityId: it.assignmentDocumentId,
        action: AuditAction.RETURN,
        after: { itemId },
      });
    }
    return tx.userAssignmentItem.findUniqueOrThrow({ where: { id: itemId } });
  });
  res.json({ message: 'Kalem iade alındı.', item });
});

doc({
  method: 'delete',
  path: '/user-assignments/items/:itemId',
  tag: 'Zimmet Belgeleri',
  summary: 'Hatalı eklenen kalemi sil',
});
documentsRouter.delete('/items/:itemId', authorize('documents:write'), async (req, res) => {
  const itemId = parseId(req, 'itemId');
  const ctx = ctxOf(req);
  await prisma.$transaction(async (tx) => {
    const it = await tx.userAssignmentItem.findFirst({
      where: { id: itemId, document: { deletedAt: null } },
    });
    if (!it) throw notFound('Kalem bulunamadı.');
    if (it.assetAssignmentId) throw conflict('Envantere bağlı kalem silinemez; iade alın.');
    if (it.returnedAt) throw conflict('İade edilmiş kalem geçmiş kaydıdır, silinemez.');
    await tx.userAssignmentItem.delete({ where: { id: itemId } });
    await closeDocumentIfComplete(tx, it.assignmentDocumentId);
    await audit(tx, ctx, {
      entityType: 'UserAssignmentDocument',
      entityId: it.assignmentDocumentId,
      action: AuditAction.UPDATE,
      before: { removedItem: it },
    });
  });
  res.json({ message: 'Kalem silindi.' });
});

doc({
  method: 'get',
  path: '/user-assignments/:id/pdf',
  tag: 'Zimmet Belgeleri',
  summary: 'Belge tutanağı PDF',
  binary: 'application/pdf',
});
documentsRouter.get('/:id/pdf', authorize('documents:read'), async (req, res) => {
  const d = await findDocument(parseId(req), ctxOf(req));
  const e = escapeHtml;
  const rows = d.items
    .map(
      (it, i) => `<tr><td>${i + 1}</td><td>${e(itemTypeLabel[it.itemType])}</td>
        <td>${e(it.asset?.assetTag ?? '-')}</td><td>${e(it.brandModel ?? '-')}</td>
        <td>${e(it.serialNumber ?? it.imei ?? '-')}</td><td>${e(it.description ?? '')}${it.phoneNumber ? ' Tel: ' + e(it.phoneNumber) : ''}</td>
        <td>${it.returnedAt ? 'İade: ' + e(formatDateTr(it.returnedAt)) : 'Zimmetli'}</td></tr>`
    )
    .join('');
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><style>${pdfBaseStyle}</style></head><body>
    <div class="meta"><span>Belge No: ${e(d.documentNo)}</span><span>Teslim Tarihi: ${e(formatDateTr(d.deliveryDate))}</span></div>
    <h1>PERSONEL ZİMMET TUTANAĞI</h1>
    <div class="section">PERSONEL</div>
    <table>
      <tr><td class="label">Ad Soyad</td><td>${e(d.user.name)}</td></tr>
      <tr><td class="label">E-posta</td><td>${e(d.user.email)}</td></tr>
      <tr><td class="label">Departman</td><td>${e(d.department ?? '-')}</td></tr>
    </table>
    <div class="section">TESLİM EDİLEN MALZEMELER</div>
    <table><tr><th>#</th><th>Cins</th><th>Etiket</th><th>Marka/Model</th><th>Seri/IMEI</th><th>Açıklama</th><th>Durum</th></tr>${rows || '<tr><td colspan="7">Kalem yok</td></tr>'}</table>
    ${d.notes ? `<div class="note">Not: ${e(d.notes)}</div>` : ''}
    <div class="text">Yukarıda listelenen malzemeleri eksiksiz ve çalışır durumda teslim aldım. Kullanım süresince
      kullanıcı kaynaklı hasarlardan ve şirketin bilgi güvenliği politikalarına uymaktan sorumlu olduğumu kabul ederim.</div>
    <div class="sigs">
      <div class="sig"><p>Teslim Eden</p><div class="sig-line">${e(d.createdBy?.name ?? 'Ad Soyad')}</div><p>İmza</p></div>
      <div class="sig"><p>Teslim Alan</p><div class="sig-line">${e(d.user.name)}</div><p>İmza</p></div>
    </div>
  </body></html>`;
  const pdf = await htmlToPdf(html);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="${d.documentNo}.pdf"`,
    'Content-Length': String(pdf.length),
  });
  res.send(pdf);
});
