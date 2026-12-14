import bcrypt from 'bcryptjs';
import request from 'supertest';
import { Role } from '@prisma/client';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signToken } from '../src/middleware/auth';

export const app = createApp();
export const api = () => request(app);
export { prisma };

export const PASSWORD = 'Sifre12345';
const hash = bcrypt.hashSync(PASSWORD, 4);

/** Her test dosyası temiz bir veritabanıyla başlar. */
export async function resetDb() {
  if (!process.env.DATABASE_URL?.includes('test'))
    throw new Error('resetDb yalnızca test veritabanında çalışır');
  await prisma.$executeRawUnsafe(`
    TRUNCATE "AuditLog", "UserAssignmentItem", "UserAssignmentDocument", "AssetAssignment",
             "Asset", "Category", "Location", "User", "Sequence" RESTART IDENTITY CASCADE`);
}

let seq = 0;
export async function makeUser(
  role: Role = Role.EMPLOYEE,
  extra: Partial<{ isActive: boolean; name: string }> = {}
) {
  seq += 1;
  const user = await prisma.user.create({
    data: {
      name: extra.name ?? `${role} ${seq}`,
      email: `${role.toLowerCase()}${seq}@test.local`,
      password: hash,
      role,
      isActive: extra.isActive ?? true,
    },
  });
  return { user, token: signToken(user), auth: { Authorization: `Bearer ${signToken(user)}` } };
}

export async function makeCatalog() {
  const category = await prisma.category.create({ data: { name: 'Laptop' } });
  const location = await prisma.location.create({ data: { name: 'Merkez' } });
  return { category, location };
}

/** API üzerinden cihaz oluşturur (etiket, audit vb. gerçek akışla) */
export async function makeAsset(
  auth: Record<string, string>,
  overrides: Record<string, string> = {}
) {
  const cat = (await prisma.category.findFirst()) ?? (await makeCatalog()).category;
  const loc = (await prisma.location.findFirst())!;
  seq += 1;
  const res = await api()
    .post('/api/v1/assets')
    .set(auth)
    .field({
      name: 'Laptop',
      brand: 'Dell',
      model: 'Latitude',
      serialNumber: `SN-${seq}-${Date.now()}`,
      categoryId: String(cat.id),
      locationId: String(loc.id),
      ...overrides,
    });
  if (res.status !== 201)
    throw new Error(`makeAsset başarısız: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body as { id: number; assetTag: string };
}

/** 1x1 PNG */
export const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);
