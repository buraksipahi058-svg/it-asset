import { Router } from 'express';
import { z } from 'zod';
import {
  AssetStatus,
  AuditAction,
  MaintenanceStatus,
  MaintenanceType,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { audit } from '../../lib/audit';
import { conflict, notFound } from '../../lib/errors';
import { ctxOf, emptyToUndefined, paginate, paginationQuery, parseId } from '../../lib/http';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';

/**
 * Bakım / arıza kayıtları.
 * Kural: Açık kayıt varken cihaz UNDER_MAINTENANCE olur, zimmetlenemez ve silinemez.
 * Kapatılınca sonuç durumuna (depoda/arızalı/hurda), iptal edilince önceki durumuna döner.
 */
export const maintenanceRouter = Router();
export const assetMaintenanceRouter = Router({ mergeParams: true });

const text = (max: number) =>
  z.preprocess(emptyToUndefined, z.string().trim().max(max).optional().nullable());

const openBody = z.object({
  type: z.enum(MaintenanceType, { message: 'Geçersiz bakım tipi.' }),
  title: z.string().trim().min(2, 'Başlık zorunludur.').max(200),
  description: text(4000),
  vendor: text(200),
});

const completeBody = z.object({
  resultStatus: z
    .enum([AssetStatus.IN_STORAGE, AssetStatus.FAULTY, AssetStatus.RETIRED])
    .default(AssetStatus.IN_STORAGE),
  resultNotes: text(4000),
  cost: z.preprocess(emptyToUndefined, z.coerce.number().min(0).max(1e9).optional().nullable()),
  vendor: text(200),
});

const listQuery = paginationQuery.extend({
  status: z.enum(MaintenanceStatus).optional(),
  assetId: z.coerce.number().int().positive().optional(),
  type: z.enum(MaintenanceType).optional(),
});

const include = {
  asset: { select: { id: true, assetTag: true, name: true, serialNumber: true, status: true } },
  createdBy: { select: { id: true, name: true } },
  completedBy: { select: { id: true, name: true } },
} satisfies Prisma.MaintenanceRecordInclude;

doc({
  method: 'get',
  path: '/maintenance',
  tag: 'Bakım',
  summary: 'Bakım kayıtları',
  query: listQuery,
});
maintenanceRouter.get('/', authorize('assets:export'), async (req, res) => {
  const q = listQuery.parse(req.query);
  const where: Prisma.MaintenanceRecordWhereInput = {
    ...(q.status && { status: q.status }),
    ...(q.assetId && { assetId: q.assetId }),
    ...(q.type && { type: q.type }),
  };
  const [data, total] = await prisma.$transaction([
    prisma.maintenanceRecord.findMany({
      where,
      include,
      orderBy: { startedAt: q.order },
      ...paginate(q.page, q.pageSize),
    }),
    prisma.maintenanceRecord.count({ where }),
  ]);
  res.json({ data, total, page: q.page, pageSize: q.pageSize });
});

doc({
  method: 'get',
  path: '/assets/:id/maintenance',
  tag: 'Bakım',
  summary: 'Cihazın bakım geçmişi',
});
assetMaintenanceRouter.get('/', authorize('assets:export'), async (req, res) => {
  const data = await prisma.maintenanceRecord.findMany({
    where: { assetId: parseId(req) },
    include,
    orderBy: { startedAt: 'desc' },
  });
  res.json(data);
});

doc({
  method: 'post',
  path: '/assets/:id/maintenance',
  tag: 'Bakım',
  summary: 'Bakım/arıza kaydı aç',
  body: openBody,
  status: 201,
});
assetMaintenanceRouter.post('/', authorize('maintenance:write'), async (req, res) => {
  const assetId = parseId(req);
  const input = openBody.parse(req.body);
  const ctx = ctxOf(req);
  const record = await prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findFirst({ where: { id: assetId, deletedAt: null } });
    if (!asset) throw notFound('Cihaz bulunamadı.');
    if (asset.assignedUserId) throw conflict('Zimmetli cihaz bakıma alınamaz. Önce iade alın.');
    if (asset.status === AssetStatus.RETIRED || asset.status === AssetStatus.LOST) {
      throw conflict('Hurdaya ayrılmış veya kayıp cihaz bakıma alınamaz.');
    }
    const open = await tx.maintenanceRecord.count({
      where: { assetId, status: MaintenanceStatus.OPEN },
    });
    if (open) throw conflict('Bu cihaz için zaten açık bir bakım kaydı var.');

    const r = await tx.maintenanceRecord.create({
      data: { ...input, assetId, previousStatus: asset.status, createdById: ctx.actorId },
      include,
    });
    await tx.asset.update({
      where: { id: assetId },
      data: { status: AssetStatus.UNDER_MAINTENANCE },
    });
    await audit(tx, ctx, {
      entityType: 'Asset',
      entityId: assetId,
      action: AuditAction.MAINTENANCE,
      before: { status: asset.status },
      after: { status: AssetStatus.UNDER_MAINTENANCE, maintenanceId: r.id, event: 'opened' },
    });
    return r;
  });
  res.status(201).json(record);
});

async function closeRecord(
  id: number,
  ctx: ReturnType<typeof ctxOf>,
  outcome: { kind: 'complete'; data: z.infer<typeof completeBody> } | { kind: 'cancel' }
) {
  return prisma.$transaction(async (tx) => {
    const r = await tx.maintenanceRecord.findUnique({ where: { id } });
    if (!r) throw notFound('Bakım kaydı bulunamadı.');
    if (r.status !== MaintenanceStatus.OPEN) throw conflict('Bu bakım kaydı zaten kapatılmış.');

    const newAssetStatus =
      outcome.kind === 'complete' ? outcome.data.resultStatus : r.previousStatus;
    const updated = await tx.maintenanceRecord.update({
      where: { id },
      data:
        outcome.kind === 'complete'
          ? {
              status: MaintenanceStatus.COMPLETED,
              completedAt: new Date(),
              completedById: ctx.actorId,
              resultStatus: outcome.data.resultStatus,
              resultNotes: outcome.data.resultNotes,
              cost: outcome.data.cost ?? undefined,
              ...(outcome.data.vendor && { vendor: outcome.data.vendor }),
            }
          : {
              status: MaintenanceStatus.CANCELLED,
              completedAt: new Date(),
              completedById: ctx.actorId,
            },
      include,
    });
    await tx.asset.update({ where: { id: r.assetId }, data: { status: newAssetStatus } });
    await audit(tx, ctx, {
      entityType: 'Asset',
      entityId: r.assetId,
      action: AuditAction.MAINTENANCE,
      before: { status: AssetStatus.UNDER_MAINTENANCE },
      after: {
        status: newAssetStatus,
        maintenanceId: id,
        event: outcome.kind === 'complete' ? 'completed' : 'cancelled',
      },
    });
    return updated;
  });
}

doc({
  method: 'post',
  path: '/maintenance/:id/complete',
  tag: 'Bakım',
  summary: 'Bakımı tamamla',
  body: completeBody,
});
maintenanceRouter.post('/:id/complete', authorize('maintenance:write'), async (req, res) => {
  const data = completeBody.parse(req.body ?? {});
  res.json(await closeRecord(parseId(req), ctxOf(req), { kind: 'complete', data }));
});

doc({
  method: 'post',
  path: '/maintenance/:id/cancel',
  tag: 'Bakım',
  summary: 'Bakım kaydını iptal et (cihaz önceki durumuna döner)',
});
maintenanceRouter.post('/:id/cancel', authorize('maintenance:write'), async (req, res) => {
  res.json(await closeRecord(parseId(req), ctxOf(req), { kind: 'cancel' }));
});
