import { AuditAction, Prisma } from '@prisma/client';
import type { Tx } from './prisma';
import type { Ctx } from './http';

const SECRET_KEYS = new Set(['password']);

/** Tarih, Decimal vb. değerleri JSON'a uygun hale getirir, gizli alanları atar. */
function snapshot(value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull {
  if (value === undefined || value === null) return Prisma.JsonNull;
  return JSON.parse(
    JSON.stringify(value, (key, v) => (SECRET_KEYS.has(key) ? undefined : v))
  ) as Prisma.InputJsonValue;
}

/** Sadece değişen alanları tutarak before/after üretir. */
export function diff<T extends Record<string, unknown>>(before: T, after: T) {
  const b: Record<string, unknown> = {};
  const a: Record<string, unknown> = {};
  for (const key of Object.keys(after)) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      b[key] = before[key];
      a[key] = after[key];
    }
  }
  return { before: b, after: a };
}

export async function audit(
  tx: Tx,
  ctx: Pick<Ctx, 'actorId' | 'ip'> | null,
  entry: {
    entityType: string;
    entityId: number;
    action: AuditAction;
    before?: unknown;
    after?: unknown;
  }
) {
  await tx.auditLog.create({
    data: {
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      actorId: ctx?.actorId ?? null,
      ip: ctx?.ip ?? null,
      before: snapshot(entry.before),
      after: snapshot(entry.after),
    },
  });
}
