import fs from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, makeAsset, makeCatalog, makeUser, PNG, prisma, resetDb } from './helpers';

describe('Cihazlar (Faz 1.3, 1.4, 1.6, 2.3, 2.4, 2.6, 2.7)', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  let itStaff: Awaited<ReturnType<typeof makeUser>>;
  let emp: Awaited<ReturnType<typeof makeUser>>;
  let other: Awaited<ReturnType<typeof makeUser>>;
  let catalog: Awaited<ReturnType<typeof makeCatalog>>;

  beforeAll(async () => {
    await resetDb();
    admin = await makeUser(Role.ADMIN);
    itStaff = await makeUser(Role.IT_STAFF);
    emp = await makeUser(Role.EMPLOYEE);
    other = await makeUser(Role.EMPLOYEE);
    catalog = await makeCatalog();
  });

  it("etiket otomatik ve sıralı üretilir; oluşturma audit'e kişiyle yazılır", async () => {
    const a = await makeAsset(itStaff.auth);
    const b = await makeAsset(itStaff.auth);
    expect(a.assetTag).toBe('IT-000001');
    expect(b.assetTag).toBe('IT-000002');
    const log = await prisma.auditLog.findFirst({
      where: { entityType: 'Asset', entityId: a.id, action: 'CREATE' },
    });
    expect(log?.actorId).toBe(itStaff.user.id);
  });

  it('eksik/yanlış alanlar 400; olmayan kategori 400', async () => {
    const res = await api().post('/api/v1/assets').set(admin.auth).field({ name: 'X' });
    expect(res.status).toBe(400);
    expect(res.body.details.map((d: { field: string }) => d.field)).toEqual(
      expect.arrayContaining(['brand', 'model', 'serialNumber'])
    );
    const bad = await api()
      .post('/api/v1/assets')
      .set(admin.auth)
      .field({
        name: 'X',
        brand: 'B',
        model: 'M',
        serialNumber: 'S-BAD',
        categoryId: '9999',
        locationId: String(catalog.location.id),
      });
    expect(bad.status).toBe(400);
  });

  it('satın alma tarihi opsiyonel (eski 500 hatası)', async () => {
    const a = await makeAsset(admin.auth, { purchaseDate: '' });
    expect(a.id).toBeTruthy();
  });

  it('aynı seri numarası 409', async () => {
    await makeAsset(admin.auth, { serialNumber: 'DUP-1' });
    const res = await api()
      .post('/api/v1/assets')
      .set(admin.auth)
      .field({
        name: 'X',
        brand: 'B',
        model: 'M',
        serialNumber: 'DUP-1',
        categoryId: String(catalog.category.id),
        locationId: String(catalog.location.id),
      });
    expect(res.status).toBe(409);
  });

  it('PUT yalnızca izinli alanları yazar (mass assignment engeli)', async () => {
    const a = await makeAsset(admin.auth);
    const res = await api()
      .put(`/api/v1/assets/${a.id}`)
      .set(admin.auth)
      .field({ name: 'Yeni Ad', assignedUserId: String(emp.user.id), assetTag: 'HACK', id: '999' });
    expect(res.status).toBe(200);
    const db = await prisma.asset.findUniqueOrThrow({ where: { id: a.id } });
    expect(db.name).toBe('Yeni Ad');
    expect(db.assignedUserId).toBeNull();
    expect(db.assetTag).toBe(a.assetTag);
    // IN_USE durumu PUT ile verilemez
    expect(
      (await api().put(`/api/v1/assets/${a.id}`).set(admin.auth).field({ status: 'IN_USE' })).status
    ).toBe(400);
    const log = await prisma.auditLog.findFirst({ where: { entityId: a.id, action: 'UPDATE' } });
    expect(log?.before).toMatchObject({ name: 'Laptop' });
    expect(log?.after).toMatchObject({ name: 'Yeni Ad' });
  });

  it('çalışan yalnızca kendi cihazını görür (IDOR engeli)', async () => {
    const mine = await makeAsset(admin.auth);
    const notMine = await makeAsset(admin.auth);
    await api()
      .post(`/api/v1/assets/${mine.id}/assign`)
      .set(admin.auth)
      .field('userId', String(emp.user.id));
    await api()
      .post(`/api/v1/assets/${notMine.id}/assign`)
      .set(admin.auth)
      .field('userId', String(other.user.id));

    const list = await api().get('/api/v1/assets').set(emp.auth);
    expect(list.body.data.map((a: { id: number }) => a.id)).toEqual([mine.id]);
    expect((await api().get(`/api/v1/assets/${mine.id}`).set(emp.auth)).status).toBe(200);
    expect((await api().get(`/api/v1/assets/${notMine.id}`).set(emp.auth)).status).toBe(404);
    // Çalışan yazamaz
    expect(
      (await api().put(`/api/v1/assets/${mine.id}`).set(emp.auth).field({ name: 'x' })).status
    ).toBe(403);
  });

  it('sayfalama, sıralama ve arama', async () => {
    const res = await api()
      .get('/api/v1/assets?page=1&pageSize=2&sort=assetTag&order=asc')
      .set(admin.auth);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].assetTag).toBe('IT-000001');
    expect(res.body.total).toBeGreaterThan(2);
    const search = await api().get('/api/v1/assets?q=IT-000002').set(admin.auth);
    expect(search.body.data).toHaveLength(1);
    expect((await api().get('/api/v1/assets?pageSize=1000').set(admin.auth)).status).toBe(400);
  });

  it('soft delete: geçmiş korunur, zimmetli cihaz silinemez, admin geri alabilir', async () => {
    const a = await makeAsset(admin.auth);
    await api()
      .post(`/api/v1/assets/${a.id}/assign`)
      .set(admin.auth)
      .field('userId', String(emp.user.id));
    expect((await api().delete(`/api/v1/assets/${a.id}`).set(admin.auth)).status).toBe(409);
    await api().post(`/api/v1/assets/${a.id}/return`).set(admin.auth).send({});
    expect((await api().delete(`/api/v1/assets/${a.id}`).set(itStaff.auth)).status).toBe(403);
    expect((await api().delete(`/api/v1/assets/${a.id}`).set(admin.auth)).status).toBe(200);

    expect((await api().get(`/api/v1/assets/${a.id}`).set(admin.auth)).status).toBe(404);
    expect(await prisma.assetAssignment.count({ where: { assetId: a.id } })).toBe(1);
    expect(
      await prisma.auditLog.count({ where: { entityType: 'Asset', entityId: a.id } })
    ).toBeGreaterThanOrEqual(4);

    expect((await api().get('/api/v1/assets?deleted=true').set(itStaff.auth)).status).toBe(403);
    const trash = await api().get('/api/v1/assets?deleted=true').set(admin.auth);
    expect(trash.body.data.map((x: { id: number }) => x.id)).toContain(a.id);
    expect((await api().post(`/api/v1/assets/${a.id}/restore`).set(admin.auth)).status).toBe(200);
    expect((await api().get(`/api/v1/assets/${a.id}`).set(admin.auth)).status).toBe(200);
  });

  it('dosya yükleme: resim olmayan içerik reddedilir ve diske bırakılmaz', async () => {
    const before = fs.readdirSync('tests/.uploads').length;
    const res = await api()
      .post('/api/v1/assets')
      .set(admin.auth)
      .field({
        name: 'X',
        brand: 'B',
        model: 'M',
        serialNumber: 'S-UP1',
        categoryId: String(catalog.category.id),
        locationId: String(catalog.location.id),
      })
      .attach('mainPhoto', Buffer.from('<script>alert(1)</script>'), {
        filename: 'x.png',
        contentType: 'image/png',
      });
    expect(res.status).toBe(400);
    const txt = await api()
      .post('/api/v1/assets')
      .set(admin.auth)
      .field({
        name: 'X',
        brand: 'B',
        model: 'M',
        serialNumber: 'S-UP2',
        categoryId: String(catalog.category.id),
        locationId: String(catalog.location.id),
      })
      .attach('mainPhoto', Buffer.from('hello'), { filename: 'x.html', contentType: 'text/html' });
    expect(txt.status).toBe(400);
    expect(fs.readdirSync('tests/.uploads').length).toBe(before);
  });

  it('fotoğraflar yalnızca imzalı URL ile açılır', async () => {
    const res = await api()
      .post('/api/v1/assets')
      .set(admin.auth)
      .field({
        name: 'Foto',
        brand: 'B',
        model: 'M',
        serialNumber: 'S-PH',
        categoryId: String(catalog.category.id),
        locationId: String(catalog.location.id),
      })
      .attach('mainPhoto', PNG, { filename: 'a.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    const url: string = res.body.mainPhoto[0];
    expect(url).toMatch(/^\/api\/v1\/files\/.+\?exp=\d+&sig=/);
    expect((await api().get(url)).status).toBe(200);
    expect((await api().get(url.split('?')[0])).status).toBe(403);
    expect((await api().get(url.replace(/sig=[^&]+/, 'sig=sahte'))).status).toBe(403);
    expect((await api().get('/uploads/' + res.body.photoNames[0])).status).toBe(404);
    expect((await api().get('/api/v1/files/..%2F.env?exp=9999999999&sig=x')).status).toBe(404);
  });

  it('cihaz geçmişi (audit) yalnızca yazma yetkisi olanlara', async () => {
    const a = await makeAsset(admin.auth);
    expect((await api().get(`/api/v1/assets/${a.id}/history`).set(itStaff.auth)).status).toBe(200);
    expect((await api().get(`/api/v1/assets/${a.id}/history`).set(emp.auth)).status).toBe(403);
  });
});
