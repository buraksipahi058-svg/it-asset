import { AssetStatus, AuditAction, Prisma, Role } from '@prisma/client';
import { prisma, type Tx } from '../../lib/prisma';
import { audit, diff } from '../../lib/audit';
import { badRequest, conflict, forbidden, notFound } from '../../lib/errors';
import { paginate, type Ctx } from '../../lib/http';
import { signAll } from '../../lib/files';
import { seesAll } from '../../lib/permissions';
import { nextAssetTag } from '../../lib/sequence';
import { userBriefSelect } from '../users/user.select';
import type { z } from 'zod';
import type { assetCreateBody, assetListQuery, assetUpdateBody } from './asset.schemas';

const MAX_PHOTOS = 5;

const listInclude = {
  category: { select: { id: true, name: true } },
  location: { select: { id: true, name: true } },
  assignedUser: { select: userBriefSelect },
} satisfies Prisma.AssetInclude;

const detailInclude = {
  ...listInclude,
  assignments: {
    orderBy: { assignedAt: 'desc' },
    include: {
      user: { select: userBriefSelect },
      assignedBy: { select: { id: true, name: true } },
      returnedBy: { select: { id: true, name: true } },
      documentItem: {
        select: {
          id: true,
          assignmentDocumentId: true,
          document: { select: { documentNo: true } },
        },
      },
    },
  },
} satisfies Prisma.AssetInclude;

type AssetWithPhotos = { mainPhoto: string[]; conditionVerificationPhoto: string[] };

/** Fotoğraf dosya adlarını imzalı URL'lere çevirir; adları da ayrıca döner (düzenleme için). */
export function presentAsset<T extends AssetWithPhotos>(a: T) {
  return {
    ...a,
    photoNames: a.mainPhoto,
    mainPhoto: signAll(a.mainPhoto),
    conditionVerificationPhoto: signAll(a.conditionVerificationPhoto),
  };
}

function presentDetail(a: Prisma.AssetGetPayload<{ include: typeof detailInclude }>) {
  return {
    ...presentAsset(a),
    assignments: a.assignments.map((x) => ({ ...x, conditionPhoto: signAll(x.conditionPhoto) })),
  };
}

/** Çalışan yalnızca kendi zimmetindeki cihazları görür. */
export function scopeForRole(ctx: Ctx): Prisma.AssetWhereInput {
  return seesAll(ctx.role) ? {} : { assignedUserId: ctx.actorId };
}

export const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);

/** Liste ve dışa aktarma aynı filtreyi kullanır */
export function buildAssetWhere(
  q: z.infer<typeof assetListQuery>,
  ctx: Ctx
): Prisma.AssetWhereInput {
  if (q.deleted === 'true' && ctx.role !== Role.ADMIN)
    throw forbidden('Silinmiş kayıtları yalnızca admin görebilir.');

  return {
    ...scopeForRole(ctx),
    deletedAt: q.deleted === 'true' ? { not: null } : null,
    ...(q.status && { status: q.status }),
    ...(q.categoryId && { categoryId: q.categoryId }),
    ...(q.locationId && { locationId: q.locationId }),
    ...(q.assignedUserId && seesAll(ctx.role) && { assignedUserId: q.assignedUserId }),
    ...(q.name && { name: { contains: q.name, mode: 'insensitive' } }),
    ...(q.serialNumber && { serialNumber: { contains: q.serialNumber, mode: 'insensitive' } }),
    ...(q.user && { assignedUser: { name: { contains: q.user, mode: 'insensitive' } } }),
    ...(q.warrantyWithinDays !== undefined && {
      warrantyEndDate: { gte: startOfToday(), lte: addDays(startOfToday(), q.warrantyWithinDays) },
    }),
    ...(q.q && {
      OR: (['name', 'serialNumber', 'assetTag', 'brand', 'model'] as const).map((f) => ({
        [f]: { contains: q.q, mode: 'insensitive' },
      })),
    }),
  };
}

export async function listAssets(q: z.infer<typeof assetListQuery>, ctx: Ctx) {
  const where = buildAssetWhere(q, ctx);
  const [rows, total] = await prisma.$transaction([
    prisma.asset.findMany({
      where,
      include: listInclude,
      orderBy: { [q.sort]: q.order },
      ...paginate(q.page, q.pageSize),
    }),
    prisma.asset.count({ where }),
  ]);
  return { data: rows.map(presentAsset), total, page: q.page, pageSize: q.pageSize };
}

export async function getAsset(id: number, ctx: Ctx) {
  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null, ...scopeForRole(ctx) },
    include: detailInclude,
  });
  // Çalışan başkasının cihazını sorgularsa da 404: kaydın varlığı sızdırılmaz.
  if (!asset) throw notFound('Cihaz bulunamadı.');
  if (!seesAll(ctx.role)) {
    // Çalışan, cihazın başkalarına ait geçmiş zimmetlerini görmez
    asset.assignments = asset.assignments.filter((a) => a.userId === ctx.actorId);
  }
  return presentDetail(asset);
}

async function assertCatalog(tx: Tx, categoryId?: number, locationId?: number) {
  if (
    categoryId &&
    !(await tx.category.findFirst({ where: { id: categoryId, deletedAt: null } }))
  ) {
    throw badRequest('Seçilen kategori bulunamadı.');
  }
  if (
    locationId &&
    !(await tx.location.findFirst({ where: { id: locationId, deletedAt: null } }))
  ) {
    throw badRequest('Seçilen lokasyon bulunamadı.');
  }
}

export async function createAsset(
  input: z.infer<typeof assetCreateBody>,
  photos: string[],
  ctx: Ctx,
  tx?: Tx
) {
  const run = async (t: Tx) => {
    await assertCatalog(t, input.categoryId, input.locationId);
    const asset = await t.asset.create({
      data: {
        ...input,
        assetTag: await nextAssetTag(t),
        status: AssetStatus.IN_STORAGE,
        mainPhoto: photos.slice(0, MAX_PHOTOS),
        conditionVerificationPhoto: [],
      },
      include: listInclude,
    });
    await audit(t, ctx, {
      entityType: 'Asset',
      entityId: asset.id,
      action: AuditAction.CREATE,
      after: asset,
    });
    return asset;
  };
  const asset = tx ? await run(tx) : await prisma.$transaction(run);
  return presentAsset(asset);
}

export async function updateAsset(
  id: number,
  input: z.infer<typeof assetUpdateBody>,
  photos: string[],
  ctx: Ctx
) {
  const asset = await prisma.$transaction(async (tx) => {
    const before = await tx.asset.findFirst({ where: { id, deletedAt: null } });
    if (!before) throw notFound('Cihaz bulunamadı.');
    await assertCatalog(tx, input.categoryId, input.locationId);

    const { keepPhotos, status, ...fields } = input;
    if (status && before.assignedUserId) {
      throw conflict('Zimmetli cihazın durumu değiştirilemez. Önce iade alın.');
    }
    if (status && (await tx.maintenanceRecord.count({ where: { assetId: id, status: 'OPEN' } }))) {
      throw conflict('Açık bakım kaydı olan cihazın durumu bakım kaydı kapatılarak değişir.');
    }

    const kept = keepPhotos
      ? before.mainPhoto.filter((p) => keepPhotos.includes(p))
      : before.mainPhoto;
    const mainPhoto = [...kept, ...photos];
    if (mainPhoto.length > MAX_PHOTOS)
      throw badRequest(`Bir cihaza en fazla ${MAX_PHOTOS} fotoğraf eklenebilir.`);

    const after = await tx.asset.update({
      where: { id },
      data: { ...fields, ...(status && { status }), mainPhoto },
      include: listInclude,
    });
    const { category: _c, location: _l, assignedUser: _u, ...plainAfter } = after;
    const d = diff(before as Record<string, unknown>, plainAfter as Record<string, unknown>);
    delete d.before.updatedAt;
    delete d.after.updatedAt;
    await audit(tx, ctx, { entityType: 'Asset', entityId: id, action: AuditAction.UPDATE, ...d });
    return after;
  });
  return presentAsset(asset);
}

export async function deleteAsset(id: number, ctx: Ctx) {
  await prisma.$transaction(async (tx) => {
    const asset = await tx.asset.findFirst({ where: { id, deletedAt: null } });
    if (!asset) throw notFound('Cihaz bulunamadı.');
    if (asset.assignedUserId) throw conflict('Zimmetli cihaz silinemez. Önce iade alın.');
    if (await tx.maintenanceRecord.count({ where: { assetId: id, status: 'OPEN' } })) {
      throw conflict('Açık bakım kaydı olan cihaz silinemez.');
    }
    // Soft delete: zimmet geçmişi ve denetim kayıtları korunur.
    await tx.asset.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, ctx, {
      entityType: 'Asset',
      entityId: id,
      action: AuditAction.DELETE,
      before: { assetTag: asset.assetTag, name: asset.name },
    });
  });
}

export async function restoreAsset(id: number, ctx: Ctx) {
  const asset = await prisma.$transaction(async (tx) => {
    const a = await tx.asset.findFirst({ where: { id, deletedAt: { not: null } } });
    if (!a) throw notFound('Silinmiş cihaz bulunamadı.');
    const restored = await tx.asset.update({
      where: { id },
      data: { deletedAt: null },
      include: listInclude,
    });
    await audit(tx, ctx, { entityType: 'Asset', entityId: id, action: AuditAction.RESTORE });
    return restored;
  });
  return presentAsset(asset);
}

export async function assetHistory(id: number) {
  return prisma.auditLog.findMany({
    where: { entityType: 'Asset', entityId: id },
    orderBy: { createdAt: 'desc' },
    include: { actor: { select: { id: true, name: true } } },
  });
}
