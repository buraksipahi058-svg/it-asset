import { Role } from '@prisma/client';

const { ADMIN, IT_STAFF, AUDITOR, EMPLOYEE } = Role;

/**
 * Rol → izin tablosu. Yeni bir yetki gerekiyorsa yalnızca burası değişir.
 * EMPLOYEE'nin "kendi kayıtları" kısıtı servis katmanında uygulanır.
 */
export const permissions = {
  'users:read': [ADMIN, IT_STAFF, AUDITOR],
  'users:write': [ADMIN],
  'catalog:read': [ADMIN, IT_STAFF, AUDITOR, EMPLOYEE],
  'catalog:write': [ADMIN, IT_STAFF],
  'assets:read': [ADMIN, IT_STAFF, AUDITOR, EMPLOYEE],
  'assets:write': [ADMIN, IT_STAFF],
  'assets:delete': [ADMIN],
  'assets:export': [ADMIN, IT_STAFF, AUDITOR],
  'maintenance:write': [ADMIN, IT_STAFF],
  'assignments:write': [ADMIN, IT_STAFF],
  'documents:read': [ADMIN, IT_STAFF, AUDITOR, EMPLOYEE],
  'documents:write': [ADMIN, IT_STAFF],
  'audit:read': [ADMIN, AUDITOR],
  'dashboard:read': [ADMIN, IT_STAFF, AUDITOR],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof permissions;

export const can = (role: Role, perm: Permission) =>
  (permissions[perm] as readonly Role[]).includes(role);

/** Tüm kayıtları görebilen roller (EMPLOYEE yalnızca kendini görür) */
export const seesAll = (role: Role) => role !== EMPLOYEE;
