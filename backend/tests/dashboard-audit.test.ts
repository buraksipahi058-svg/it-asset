import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, makeAsset, makeCatalog, makeUser, resetDb } from './helpers';

describe('Dashboard ve denetim kayıtları', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  let auditor: Awaited<ReturnType<typeof makeUser>>;
  let itStaff: Awaited<ReturnType<typeof makeUser>>;
  let emp: Awaited<ReturnType<typeof makeUser>>;

  beforeAll(async () => {
    await resetDb();
    admin = await makeUser(Role.ADMIN);
    auditor = await makeUser(Role.AUDITOR);
    itStaff = await makeUser(Role.IT_STAFF);
    emp = await makeUser(Role.EMPLOYEE);
    await makeCatalog();
    const a = await makeAsset(admin.auth);
    await makeAsset(admin.auth);
    await api()
      .post(`/api/v1/assets/${a.id}/assign`)
      .set(admin.auth)
      .field('userId', String(emp.user.id));
  });

  it('durum sayıları tek sorguyla doğru hesaplanır', async () => {
    const res = await api().get('/api/v1/dashboard').set(admin.auth);
    expect(res.status).toBe(200);
    expect(res.body.totalAssets).toBe(2);
    expect(res.body.statusCounts).toMatchObject({ IN_USE: 1, IN_STORAGE: 1 });
    expect(res.body.byCategory[0].count).toBe(2);
    expect(res.body.recentActivity.length).toBeGreaterThan(0);
    expect((await api().get('/api/v1/dashboard').set(emp.auth)).status).toBe(403);
  });

  it('denetim kayıtları: admin ve denetçi görür, IT personeli görmez; denetçi yazamaz', async () => {
    const res = await api().get('/api/v1/audit-logs?action=ASSIGN').set(auditor.auth);
    expect(res.status).toBe(200);
    expect(res.body.data[0].actor.id).toBe(admin.user.id);
    expect((await api().get('/api/v1/audit-logs').set(itStaff.auth)).status).toBe(403);
    expect(
      (await api().post('/api/v1/locations').set(auditor.auth).send({ name: 'X' })).status
    ).toBe(403);
  });
});
