import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, makeUser, PASSWORD, prisma, resetDb } from './helpers';

describe('Kimlik doğrulama (Faz 1.5, 1.8)', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  beforeAll(async () => {
    await resetDb();
    admin = await makeUser(Role.ADMIN);
  });

  it('doğru bilgilerle token döner, şifre dönmez ve LOGIN loglanır', async () => {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email: admin.user.email, password: PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTypeOf('string');
    expect(res.body.user.password).toBeUndefined();
    const log = await prisma.auditLog.findFirst({
      where: { action: 'LOGIN', actorId: admin.user.id },
    });
    expect(log).not.toBeNull();
  });

  it('e-posta büyük/küçük harf duyarsız', async () => {
    const res = await api()
      .post('/api/v1/auth/login')
      .send({ email: admin.user.email.toUpperCase(), password: PASSWORD });
    expect(res.status).toBe(200);
  });

  it('yanlış şifre ve olmayan kullanıcı aynı yanıtı verir (numaralandırma yok)', async () => {
    const wrong = await api()
      .post('/api/v1/auth/login')
      .send({ email: admin.user.email, password: 'yanlis-sifre' });
    const none = await api()
      .post('/api/v1/auth/login')
      .send({ email: 'yok@test.local', password: 'yanlis-sifre' });
    expect(wrong.status).toBe(401);
    expect(none.status).toBe(401);
    expect(wrong.body.error).toBe(none.body.error);
  });

  it("pasif kullanıcı giriş yapamaz ve mevcut token'ı geçersiz olur", async () => {
    const u = await makeUser(Role.EMPLOYEE);
    await prisma.user.update({ where: { id: u.user.id }, data: { isActive: false } });
    const login = await api()
      .post('/api/v1/auth/login')
      .send({ email: u.user.email, password: PASSWORD });
    expect(login.status).toBe(401);
    const me = await api().get('/api/v1/auth/me').set(u.auth);
    expect(me.status).toBe(401);
  });

  it('token yok / bozuk token: 401', async () => {
    expect((await api().get('/api/v1/assets')).status).toBe(401);
    expect((await api().get('/api/v1/assets').set('Authorization', 'Bearer bozuk')).status).toBe(
      401
    );
  });

  it('geçersiz gövde: 400 ve alan detayları', async () => {
    const res = await api().post('/api/v1/auth/login').send({ email: 'eposta-degil' });
    expect(res.status).toBe(400);
    expect(res.body.details.length).toBeGreaterThan(0);
  });

  it('güvenlik başlıkları (helmet) ve request id', async () => {
    const res = await api().get('/health');
    expect(res.status).toBe(200);
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-request-id']).toBeTruthy();
  });

  it('bilinmeyen adres JSON 404 döner', async () => {
    const res = await api().get('/api/v1/yok').set(admin.auth);
    expect(res.status).toBe(404);
    expect(res.body.error).toBeTruthy();
  });

  it('OpenAPI dokümanı yayınlanır', async () => {
    const res = await api().get('/api/v1/openapi.json');
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.paths)).toContain('/api/v1/assets/{id}/assign');
  });
});
