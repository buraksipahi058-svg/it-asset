import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, makeAsset, makeCatalog, makeUser, prisma, resetDb } from './helpers';

describe('Kullanıcı bazlı zimmet belgeleri (Faz 2.5, 2.6)', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  let emp: Awaited<ReturnType<typeof makeUser>>;
  let other: Awaited<ReturnType<typeof makeUser>>;

  beforeAll(async () => {
    await resetDb();
    admin = await makeUser(Role.ADMIN);
    emp = await makeUser(Role.EMPLOYEE);
    other = await makeUser(Role.EMPLOYEE);
    await makeCatalog();
  });

  const newDoc = (userId: number) =>
    api()
      .post('/api/v1/user-assignments')
      .set(admin.auth)
      .send({ userId, deliveryDate: '2026-12-14' });

  it('belge numarası otomatik ve sıralı', async () => {
    const d1 = await newDoc(emp.user.id);
    const d2 = await newDoc(emp.user.id);
    expect(d1.status).toBe(201);
    expect(d1.body.documentNo).toBe('ZIM-2026-0001');
    expect(d2.body.documentNo).toBe('ZIM-2026-0002');
  });

  it('envanterdeki cihaz kalem olarak eklenince gerçekten zimmetlenir; iadede her şey birlikte kapanır', async () => {
    const asset = await makeAsset(admin.auth);
    const d = (await newDoc(emp.user.id)).body;

    const item = await api()
      .post(`/api/v1/user-assignments/${d.id}/items`)
      .set(admin.auth)
      .send({ itemType: 'NOTEBOOK', assetId: asset.id });
    expect(item.status).toBe(201);
    expect(item.body.serialNumber).toBeTruthy();
    let a = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(a.status).toBe('IN_USE');
    expect(a.assignedUserId).toBe(emp.user.id);

    // Aynı cihaz başka belgeye eklenemez
    const d2 = (await newDoc(other.user.id)).body;
    expect(
      (
        await api()
          .post(`/api/v1/user-assignments/${d2.id}/items`)
          .set(admin.auth)
          .send({ itemType: 'NOTEBOOK', assetId: asset.id })
      ).status
    ).toBe(409);

    const ret = await api()
      .post(`/api/v1/user-assignments/items/${item.body.id}/return`)
      .set(admin.auth);
    expect(ret.status).toBe(200);
    a = await prisma.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(a.status).toBe('IN_STORAGE');
    const doc = await prisma.userAssignmentDocument.findUniqueOrThrow({ where: { id: d.id } });
    expect(doc.returnDate).not.toBeNull();
  });

  it('cihaz ekranından yapılan iade belgedeki kalemi de kapatır', async () => {
    const asset = await makeAsset(admin.auth);
    const d = (await newDoc(emp.user.id)).body;
    const item = (
      await api()
        .post(`/api/v1/user-assignments/${d.id}/items`)
        .set(admin.auth)
        .send({ itemType: 'NOTEBOOK', assetId: asset.id })
    ).body;
    await api().post(`/api/v1/assets/${asset.id}/return`).set(admin.auth).send({});
    const it_ = await prisma.userAssignmentItem.findUniqueOrThrow({ where: { id: item.id } });
    expect(it_.returnedAt).not.toBeNull();
    expect(
      (await prisma.userAssignmentDocument.findUniqueOrThrow({ where: { id: d.id } })).returnDate
    ).not.toBeNull();
  });

  it('serbest kalem, geçersiz tip, boş kalem, kapalı belge', async () => {
    const d = (await newDoc(emp.user.id)).body;
    expect(
      (
        await api()
          .post(`/api/v1/user-assignments/${d.id}/items`)
          .set(admin.auth)
          .send({ itemType: 'LAPTOP', brandModel: 'x' })
      ).status
    ).toBe(400);
    expect(
      (
        await api()
          .post(`/api/v1/user-assignments/${d.id}/items`)
          .set(admin.auth)
          .send({ itemType: 'PHONE' })
      ).status
    ).toBe(400);
    const phone = await api()
      .post(`/api/v1/user-assignments/${d.id}/items`)
      .set(admin.auth)
      .send({ itemType: 'PHONE', brandModel: 'iPhone 15', imei: '123' });
    expect(phone.status).toBe(201);

    expect((await api().delete(`/api/v1/user-assignments/${d.id}`).set(admin.auth)).status).toBe(
      409
    );
    await api().post(`/api/v1/user-assignments/items/${phone.body.id}/return`).set(admin.auth);
    expect(
      (await api().post(`/api/v1/user-assignments/items/${phone.body.id}/return`).set(admin.auth))
        .status
    ).toBe(409);
    expect(
      (await api().delete(`/api/v1/user-assignments/items/${phone.body.id}`).set(admin.auth)).status
    ).toBe(409);
    expect(
      (
        await api()
          .post(`/api/v1/user-assignments/${d.id}/items`)
          .set(admin.auth)
          .send({ itemType: 'BAG', description: 'Çanta' })
      ).status
    ).toBe(409);
    expect((await api().delete(`/api/v1/user-assignments/${d.id}`).set(admin.auth)).status).toBe(
      200
    );
  });

  it('çalışan yalnızca kendi belgelerini görür ve değiştiremez', async () => {
    const mine = (await newDoc(emp.user.id)).body;
    const theirs = (await newDoc(other.user.id)).body;
    const list = await api().get('/api/v1/user-assignments').set(emp.auth);
    expect(list.body.data.every((d: { userId: number }) => d.userId === emp.user.id)).toBe(true);
    expect((await api().get(`/api/v1/user-assignments/${mine.id}`).set(emp.auth)).status).toBe(200);
    expect((await api().get(`/api/v1/user-assignments/${theirs.id}`).set(emp.auth)).status).toBe(
      404
    );
    expect(
      (await api().post('/api/v1/user-assignments').set(emp.auth).send({ userId: emp.user.id }))
        .status
    ).toBe(403);
  });

  it('belge PDF', async () => {
    const d = (await newDoc(emp.user.id)).body;
    await api()
      .post(`/api/v1/user-assignments/${d.id}/items`)
      .set(admin.auth)
      .send({ itemType: 'BAG', description: '<b>Çanta</b>' });
    const res = await api().get(`/api/v1/user-assignments/${d.id}/pdf`).set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
  });
});
