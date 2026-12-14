import { Router } from 'express';
import { z } from 'zod';
import { AuditAction, Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { paginate, paginationQuery } from '../../lib/http';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';

export const auditRouter = Router();

const listQuery = paginationQuery.extend({
  entityType: z.string().trim().optional(),
  entityId: z.coerce.number().int().positive().optional(),
  actorId: z.coerce.number().int().positive().optional(),
  action: z.enum(AuditAction).optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

doc({
  method: 'get',
  path: '/audit-logs',
  tag: 'Denetim',
  summary: 'Denetim kayıtları',
  query: listQuery,
});
auditRouter.get('/', authorize('audit:read'), async (req, res) => {
  const q = listQuery.parse(req.query);
  const where: Prisma.AuditLogWhereInput = {
    ...(q.entityType && { entityType: q.entityType }),
    ...(q.entityId && { entityId: q.entityId }),
    ...(q.actorId && { actorId: q.actorId }),
    ...(q.action && { action: q.action }),
    ...((q.from || q.to) && {
      createdAt: { ...(q.from && { gte: q.from }), ...(q.to && { lte: q.to }) },
    }),
  };
  const [data, total] = await prisma.$transaction([
    prisma.auditLog.findMany({
      where,
      orderBy: { createdAt: q.order },
      include: { actor: { select: { id: true, name: true, email: true } } },
      ...paginate(q.page, q.pageSize),
    }),
    prisma.auditLog.count({ where }),
  ]);
  res.json({ data, total, page: q.page, pageSize: q.pageSize });
});
