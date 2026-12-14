import bcrypt from 'bcryptjs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, makeAsset, makeCatalog, makeUser, prisma, resetDb } from './helpers';

describe('Kullanıcı uçları güvenliği (Faz 1.1 / K1)', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  let it_: Awaited<ReturnType<typeof makeUser>>;
  let emp: Awaited<ReturnType<typeof makeUser>>;
  beforeAll(async () => {
    await resetDb();
    admin = await makeUser(Role.ADMIN);
    it_ = await makeUser(Role.IT_STAFF);
    emp = await makeUser(Role.EMPLOYEE);
    await makeCatalog();
  });

  const body = {
    name: 'Yeni Kişi',
    email: 'yeni@test.local',
    password: 'GuvenliSifre1',
    role: 'ADMIN',
  };

  it('token olmadan 401', async () => {
    expect((await api().post('/api/v1/users').send(body)).status).toBe(401);
    expect((await api().get('/api/v1/users')).status).toBe(401);
  });

  it('çalışan 403, IT personeli okuyabilir ama oluşturamaz', async () => {
    expect((await api().get('/api/v1/users').set(emp.auth)).status).toBe(403);
    expect((await api().get('/api/v1/users').set(it_.auth)).status).toBe(200);
    expect((await api().post('/api/v1/users').set(it_.auth).send(body)).status).toBe(403);
  });

  it('admin oluşturur; şifre bcrypt ile saklanır ve hiçbir yanıtta dönmez', async () => {
    const res = await api().post('/api/v1/users').set(admin.auth).send(body);
    expect(res.status).toBe(201);
    expect(res.body.password).toBeUndefined();
    const db = await prisma.user.findUniqueOrThrow({ where: { id: res.body.id } });
    expect(db.password).not.toBe(body.password);
    expect(await bcrypt.compare(body.password, db.password)).toBe(true);

    const list = await api().get('/api/v1/users').set(admin.auth);
    expect(list.body.data.every((u: Record<string, unknown>) => !('password' in u))).toBe(true);
    const audit = await prisma.auditLog.findFirst({
      where: { entityType: 'User', entityId: res.body.id },
    });
    expect(JSON.stringify(audit?.after)).not.toContain('password');
  });

  it('aynı e-posta 409, zayıf şifre ve geçersiz rol 400', async () => {
    expect((await api().post('/api/v1/users').set(admin.auth).send(body)).status).toBe(409);
    expect(
      (
        await api()
          .post('/api/v1/users')
          .set(admin.auth)
          .send({ ...body, email: 'a@test.local', password: '123' })
      ).status
    ).toBe(400);
    expect(
      (
        await api()
          .post('/api/v1/users')
          .set(admin.auth)
          .send({ ...body, email: 'b@test.local', role: 'SUPERUSER' })
      ).status
    ).toBe(400);
  });

  it('admin kendini silemez / pasifleştiremez', async () => {
    expect((await api().delete(`/api/v1/users/${admin.user.id}`).set(admin.auth)).status).toBe(400);
    expect(
      (await api().put(`/api/v1/users/${admin.user.id}`).set(admin.auth).send({ isActive: false }))
        .status
    ).toBe(400);
  });

  it('üzerinde zimmet olan kullanıcı silinemez', async () => {
    const asset = await makeAsset(admin.auth);
    await api()
      .post(`/api/v1/assets/${asset.id}/assign`)
      .set(admin.auth)
      .field('userId', String(emp.user.id));
    const res = await api().delete(`/api/v1/users/${emp.user.id}`).set(admin.auth);
    expect(res.status).toBe(409);
  });

  it('sayfalama yanıt biçimi', async () => {
    const res = await api().get('/api/v1/users?page=1&pageSize=2').set(admin.auth);
    expect(res.body).toMatchObject({ page: 1, pageSize: 2 });
    expect(res.body.data.length).toBe(2);
    expect(res.body.total).toBeGreaterThanOrEqual(4);
  });
});
