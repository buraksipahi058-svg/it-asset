import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, makeAsset, makeUser, resetDb } from './helpers';

describe('Kategori ve lokasyon', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  let emp: Awaited<ReturnType<typeof makeUser>>;
  beforeAll(async () => {
    await resetDb();
    admin = await makeUser(Role.ADMIN);
    emp = await makeUser(Role.EMPLOYEE);
  });

  it('çalışan okuyabilir, yazamaz', async () => {
    expect((await api().get('/api/v1/categories').set(emp.auth)).status).toBe(200);
    expect((await api().post('/api/v1/categories').set(emp.auth).send({ name: 'X' })).status).toBe(
      403
    );
  });

  it('kategori döngüsü engellenir', async () => {
    const a = (await api().post('/api/v1/categories').set(admin.auth).send({ name: 'Ana' })).body;
    const b = (
      await api().post('/api/v1/categories').set(admin.auth).send({ name: 'Alt', parentId: a.id })
    ).body;
    const res = await api()
      .put(`/api/v1/categories/${a.id}`)
      .set(admin.auth)
      .send({ parentId: b.id });
    expect(res.status).toBe(400);
  });

  it('kullanımdaki kategori/lokasyon silinemez, boş olan silinir', async () => {
    await api().post('/api/v1/locations').set(admin.auth).send({ name: 'Depo' });
    const asset = await makeAsset(admin.auth);
    const detail = (await api().get(`/api/v1/assets/${asset.id}`).set(admin.auth)).body;
    expect(
      (await api().delete(`/api/v1/categories/${detail.categoryId}`).set(admin.auth)).status
    ).toBe(409);
    expect(
      (await api().delete(`/api/v1/locations/${detail.locationId}`).set(admin.auth)).status
    ).toBe(409);
    const empty = (await api().post('/api/v1/locations').set(admin.auth).send({ name: 'Boş' }))
      .body;
    expect((await api().delete(`/api/v1/locations/${empty.id}`).set(admin.auth)).status).toBe(200);
    const list = (await api().get('/api/v1/locations').set(admin.auth)).body;
    expect(list.find((l: { id: number }) => l.id === empty.id)).toBeUndefined();
  });
});
