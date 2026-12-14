import { Router } from 'express';
import { AssetStatus, MaintenanceStatus } from '@prisma/client';
import { addDays, presentAsset, startOfToday } from '../assets/asset.service';
import { prisma } from '../../lib/prisma';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';

export const dashboardRouter = Router();

doc({ method: 'get', path: '/dashboard', tag: 'Dashboard', summary: 'Özet istatistikler' });
dashboardRouter.get('/', authorize('dashboard:read'), async (_req, res) => {
  const alive = { deletedAt: null };
  const today = startOfToday();
  const notRetired = { ...alive, status: { notIn: [AssetStatus.RETIRED, AssetStatus.LOST] } };
  const [
    byStatus,
    byCategory,
    openDocuments,
    recentActivity,
    expired,
    expiringSoon,
    openMaintenance,
  ] = await Promise.all([
    prisma.asset.groupBy({ by: ['status'], where: alive, _count: { _all: true } }),
    prisma.asset.groupBy({ by: ['categoryId'], where: alive, _count: { _all: true } }),
    prisma.userAssignmentDocument.count({ where: { deletedAt: null, returnDate: null } }),
    prisma.auditLog.findMany({
      take: 10,
      orderBy: { createdAt: 'desc' },
      where: { action: { not: 'LOGIN' } },
      include: { actor: { select: { id: true, name: true } } },
    }),
    prisma.asset.count({ where: { ...notRetired, warrantyEndDate: { lt: today } } }),
    prisma.asset.findMany({
      where: { ...notRetired, warrantyEndDate: { gte: today, lte: addDays(today, 60) } },
      orderBy: { warrantyEndDate: 'asc' },
      take: 10,
      include: {
        category: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
        assignedUser: { select: { id: true, name: true, email: true, department: true } },
      },
    }),
    prisma.maintenanceRecord.count({ where: { status: MaintenanceStatus.OPEN } }),
  ]);

  const statusCounts = Object.fromEntries(Object.values(AssetStatus).map((s) => [s, 0])) as Record<
    AssetStatus,
    number
  >;
  for (const row of byStatus) statusCounts[row.status] = row._count._all;

  const categories = await prisma.category.findMany({
    where: { id: { in: byCategory.map((c) => c.categoryId) } },
    select: { id: true, name: true },
  });
  const catName = new Map(categories.map((c) => [c.id, c.name]));

  res.json({
    totalAssets: Object.values(statusCounts).reduce((a, b) => a + b, 0),
    statusCounts,
    // Eski istemcilerle uyumluluk için
    inUseCount: statusCounts.IN_USE,
    inStorageCount: statusCounts.IN_STORAGE,
    faultyCount: statusCounts.FAULTY,
    lostCount: statusCounts.LOST,
    maintenanceCount: statusCounts.UNDER_MAINTENANCE,
    byCategory: byCategory
      .map((c) => ({
        categoryId: c.categoryId,
        name: catName.get(c.categoryId) ?? '-',
        count: c._count._all,
      }))
      .sort((a, b) => b.count - a.count),
    openDocuments,
    recentActivity,
    warranty: { expired, expiringSoon: expiringSoon.map(presentAsset) },
    openMaintenance,
  });
});
