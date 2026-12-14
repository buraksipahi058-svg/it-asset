import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { api, resetDb } from './helpers';

describe('Login hız sınırı (Faz 1.5)', () => {
  beforeAll(async () => {
    await resetDb();
    process.env.ENABLE_RATE_LIMIT_IN_TEST = 'true';
  });
  afterAll(() => {
    delete process.env.ENABLE_RATE_LIMIT_IN_TEST;
  });

  it('15 dakikada 10 denemeden sonra 429 döner', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 11; i++) {
      const res = await api()
        .post('/api/v1/auth/login')
        .send({ email: 'x@test.local', password: 'yanlis' });
      statuses.push(res.status);
    }
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
