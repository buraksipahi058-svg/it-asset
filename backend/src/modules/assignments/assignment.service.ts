import { AssetStatus, AuditAction } from '@prisma/client';
import type { Tx } from '../../lib/prisma';
import type { Ctx } from '../../lib/http';
import { audit } from '../../lib/audit';
import { badRequest, conflict, notFound } from '../../lib/errors';

/**
 * Zimmet kuralları TEK yerde. Hem cihaz ekranı hem de kullanıcı bazlı zimmet belgesi
 * bu fonksiyonları kullanır; böylece iki model hiçbir zaman çelişmez.
 * Her zaman bir transaction (tx) içinde çağrılmalıdır.
 */
export async function assignAssetTx(
  tx: Tx,
  ctx: Ctx,
  input: { assetId: number; userId: number; notes?: string | null; photos?: string[] }
) {
  const user = await tx.user.findFirst({
    where: { id: input.userId, deletedAt: null, isActive: true },
    select: { id: true, name: true },
  });
  if (!user) throw badRequest('Zimmetlenecek kullanıcı bulunamadı veya pasif.');

  // Koşullu güncelleme: yarış durumunda iki kişi aynı cihazı aynı anda zimmetleyemez.
  const photos = input.photos ?? [];
  const { count } = await tx.asset.updateMany({
    where: {
      id: input.assetId,
      deletedAt: null,
      assignedUserId: null,
      status: AssetStatus.IN_STORAGE,
    },
    data: {
      assignedUserId: user.id,
      status: AssetStatus.IN_USE,
      ...(photos.length && { conditionVerificationPhoto: photos }),
    },
  });
  if (count === 0) {
    const asset = await tx.asset.findFirst({ where: { id: input.assetId, deletedAt: null } });
    if (!asset) throw notFound('Cihaz bulunamadı.');
    if (asset.assignedUserId) throw conflict('Cihaz zaten zimmetli. Önce iade alın.');
    throw conflict('Yalnızca depodaki (IN_STORAGE) cihazlar zimmetlenebilir.');
  }

  const assignment = await tx.assetAssignment.create({
    data: {
      assetId: input.assetId,
      userId: user.id,
      assignedById: ctx.actorId,
      notes: input.notes ?? null,
      conditionPhoto: photos,
    },
  });

  await audit(tx, ctx, {
    entityType: 'Asset',
    entityId: input.assetId,
    action: AuditAction.ASSIGN,
    before: { status: AssetStatus.IN_STORAGE, assignedUserId: null },
    after: { status: AssetStatus.IN_USE, assignedUserId: user.id, assignmentId: assignment.id },
  });
  return assignment;
}

export const returnStatuses = [
  AssetStatus.IN_STORAGE,
  AssetStatus.FAULTY,
  AssetStatus.UNDER_MAINTENANCE,
] as const;

export async function returnAssetTx(
  tx: Tx,
  ctx: Ctx,
  input: { assetId: number; notes?: string | null; status?: (typeof returnStatuses)[number] }
) {
  const asset = await tx.asset.findFirst({ where: { id: input.assetId, deletedAt: null } });
  if (!asset) throw notFound('Cihaz bulunamadı.');
  if (!asset.assignedUserId) throw conflict('Cihaz zaten zimmetli değil.');

  const open = await tx.assetAssignment.findFirst({
    where: { assetId: asset.id, returnedAt: null },
    orderBy: { assignedAt: 'desc' },
    include: { documentItem: true },
  });

  const now = new Date();
  const newStatus = input.status ?? AssetStatus.IN_STORAGE;
  await tx.asset.update({
    where: { id: asset.id },
    data: { assignedUserId: null, status: newStatus },
  });

  if (open) {
    await tx.assetAssignment.update({
      where: { id: open.id },
      data: { returnedAt: now, returnedById: ctx.actorId, returnNotes: input.notes ?? null },
    });
    // Zimmet bir belgeye bağlıysa belgedeki kalem de iade edilmiş olur
    if (open.documentItem && !open.documentItem.returnedAt) {
      await tx.userAssignmentItem.update({
        where: { id: open.documentItem.id },
        data: { returnedAt: now },
      });
      await closeDocumentIfComplete(tx, open.documentItem.assignmentDocumentId, now);
    }
  }

  await audit(tx, ctx, {
    entityType: 'Asset',
    entityId: asset.id,
    action: AuditAction.RETURN,
    before: { status: asset.status, assignedUserId: asset.assignedUserId },
    after: { status: newStatus, assignedUserId: null, assignmentId: open?.id ?? null },
  });
  return { assignmentId: open?.id ?? null, status: newStatus };
}

/** Belgedeki tüm kalemler iade edildiyse belgeyi kapatır. */
export async function closeDocumentIfComplete(tx: Tx, documentId: number, at = new Date()) {
  const remaining = await tx.userAssignmentItem.count({
    where: { assignmentDocumentId: documentId, returnedAt: null },
  });
  if (remaining === 0) {
    await tx.userAssignmentDocument.update({ where: { id: documentId }, data: { returnDate: at } });
  }
}
