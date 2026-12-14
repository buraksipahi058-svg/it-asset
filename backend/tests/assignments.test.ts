import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { escapeHtml } from '../src/lib/html';
import { api, makeAsset, makeCatalog, makeUser, PNG, prisma, resetDb } from './helpers';

describe('Zimmet (Faz 1.2, 1.7, 2.2)', () => {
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

  it('eski korumasız /assignments/:id/assign rotası artık yok (K2)', async () => {
    expect((await api().post('/api/v1/assignments/1/assign')).status).toBe(401);
    expect((await api().post('/api/v1/assignments/1/assign').set(admin.auth)).status).toBe(404);
    expect((await api().post('/assignments/1/assign')).status).toBe(404);
  });

  it('zimmet + iade: durum, geçmiş ve audit (kim yaptı) tutarlı', async () => {
    const a = await makeAsset(admin.auth);
    const assign = await api()
      .post(`/api/v1/assets/${a.id}/assign`)
      .set(admin.auth)
      .field({ userId: String(emp.user.id), notes: 'Yeni başlayan' })
      .attach('conditionPhoto', PNG, { filename: 'c.png', contentType: 'image/png' });
    expect(assign.status).toBe(200);

    let db = await prisma.asset.findUniqueOrThrow({ where: { id: a.id } });
    expect(db.status).toBe('IN_USE');
    expect(db.assignedUserId).toBe(emp.user.id);
    expect(db.conditionVerificationPhoto).toHaveLength(1);

    const ret = await api()
      .post(`/api/v1/assets/${a.id}/return`)
      .set(admin.auth)
      .send({ status: 'FAULTY', notes: 'Ekran kırık' });
    expect(ret.status).toBe(200);
    db = await prisma.asset.findUniqueOrThrow({ where: { id: a.id } });
    expect(db.status).toBe('FAULTY');
    expect(db.assignedUserId).toBeNull();

    const history = await prisma.assetAssignment.findFirstOrThrow({ where: { assetId: a.id } });
    expect(history.assignedById).toBe(admin.user.id);
    expect(history.returnedById).toBe(admin.user.id);
    expect(history.returnNotes).toBe('Ekran kırık');

    const actions = (
      await prisma.auditLog.findMany({ where: { entityId: a.id, entityType: 'Asset' } })
    ).map((l) => l.action);
    expect(actions).toEqual(expect.arrayContaining(['CREATE', 'ASSIGN', 'RETURN']));
  });

  it('zimmetli cihaz tekrar zimmetlenemez; depoda olmayan cihaz zimmetlenemez; boştaki iade edilemez', async () => {
    const a = await makeAsset(admin.auth);
    await api()
      .post(`/api/v1/assets/${a.id}/assign`)
      .set(admin.auth)
      .field('userId', String(emp.user.id));
    expect(
      (
        await api()
          .post(`/api/v1/assets/${a.id}/assign`)
          .set(admin.auth)
          .field('userId', String(other.user.id))
      ).status
    ).toBe(409);
    expect(await prisma.assetAssignment.count({ where: { assetId: a.id } })).toBe(1);

    const b = await makeAsset(admin.auth);
    await api().put(`/api/v1/assets/${b.id}`).set(admin.auth).field({ status: 'FAULTY' });
    expect(
      (
        await api()
          .post(`/api/v1/assets/${b.id}/assign`)
          .set(admin.auth)
          .field('userId', String(emp.user.id))
      ).status
    ).toBe(409);
    expect(
      (await api().post(`/api/v1/assets/${b.id}/return`).set(admin.auth).send({})).status
    ).toBe(409);
  });

  it('eşzamanlı iki zimmet isteğinden yalnızca biri başarılı olur', async () => {
    const a = await makeAsset(admin.auth);
    const [r1, r2] = await Promise.all([
      api()
        .post(`/api/v1/assets/${a.id}/assign`)
        .set(admin.auth)
        .field('userId', String(emp.user.id)),
      api()
        .post(`/api/v1/assets/${a.id}/assign`)
        .set(admin.auth)
        .field('userId', String(other.user.id)),
    ]);
    expect([r1.status, r2.status].sort()).toEqual([200, 409]);
    expect(await prisma.assetAssignment.count({ where: { assetId: a.id } })).toBe(1);
  });

  it('pasif kullanıcıya zimmet yapılamaz', async () => {
    const passive = await makeUser(Role.EMPLOYEE, { isActive: false });
    const a = await makeAsset(admin.auth);
    expect(
      (
        await api()
          .post(`/api/v1/assets/${a.id}/assign`)
          .set(admin.auth)
          .field('userId', String(passive.user.id))
      ).status
    ).toBe(400);
  });

  it('"Üzerimdeki zimmetler" yalnızca kendi açık zimmetlerini döner', async () => {
    const res = await api().get('/api/v1/assignments/mine').set(emp.auth);
    expect(res.status).toBe(200);
    expect(
      res.body.every(
        (r: { userId: number; returnedAt: null }) =>
          r.userId === emp.user.id && r.returnedAt === null
      )
    ).toBe(true);
  });

  it('HTML kaçışı (PDF şablonu için)', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">')).toBe(
      '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
    );
    expect(escapeHtml(null)).toBe('');
  });

  it('PDF: admin indirir, çalışan yalnızca kendi tutanağını indirir', async () => {
    const a = await makeAsset(admin.auth, { name: '<script>alert(1)</script> Laptop' });
    await api()
      .post(`/api/v1/assets/${a.id}/assign`)
      .set(admin.auth)
      .field('userId', String(emp.user.id));
    const assignment = await prisma.assetAssignment.findFirstOrThrow({ where: { assetId: a.id } });

    const pdf = await api()
      .get(`/api/v1/assignments/${assignment.id}/pdf`)
      .set(admin.auth)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(pdf.status).toBe(200);
    expect(pdf.headers['content-type']).toContain('application/pdf');
    expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');

    expect((await api().get(`/api/v1/assignments/${assignment.id}/pdf`).set(emp.auth)).status).toBe(
      200
    );
    expect(
      (await api().get(`/api/v1/assignments/${assignment.id}/pdf`).set(other.auth)).status
    ).toBe(404);
  });
});
