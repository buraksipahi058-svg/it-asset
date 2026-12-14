import type { Role } from '../api/types';

// Backend'deki src/lib/permissions.ts ile aynı tablo (arayüzde buton/menü gizlemek için).
// Asıl yetki kontrolü her zaman backend'dedir.
const ALL: Role[] = ['ADMIN', 'IT_STAFF', 'AUDITOR', 'EMPLOYEE'];
export const permissions = {
  'users:read': ['ADMIN', 'IT_STAFF', 'AUDITOR'],
  'users:write': ['ADMIN'],
  'catalog:read': ALL,
  'catalog:write': ['ADMIN', 'IT_STAFF'],
  'assets:read': ALL,
  'assets:write': ['ADMIN', 'IT_STAFF'],
  'assets:delete': ['ADMIN'],
  'assets:export': ['ADMIN', 'IT_STAFF', 'AUDITOR'],
  'maintenance:write': ['ADMIN', 'IT_STAFF'],
  'assignments:write': ['ADMIN', 'IT_STAFF'],
  'documents:read': ALL,
  'documents:write': ['ADMIN', 'IT_STAFF'],
  'audit:read': ['ADMIN', 'AUDITOR'],
  'dashboard:read': ['ADMIN', 'IT_STAFF', 'AUDITOR'],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof permissions;
export const can = (role: Role | undefined, perm: Permission) =>
  !!role && (permissions[perm] as Role[]).includes(role);
