import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { Role } from '@prisma/client';
import { api, makeAsset, makeCatalog, makeUser, prisma, resetDb } from './helpers';

const binary = (res: import('supertest').Test) =>
  res.buffer(true).parse((r, cb) => {
    const chunks: Buffer[] = [];
    r.on('data', (c: Buffer) => chunks.push(c));
    r.on('end', () => cb(null, Buffer.concat(chunks)));
  });

describe('Faz 5 özellikleri', () => {
  let admin: Awaited<ReturnType<typeof makeUser>>;
  let auditor: Awaited<ReturnType<typeof makeUser>>;
  let emp: Awaited<ReturnType<typeof makeUser>>;
  let other: Awaited<ReturnType<typeof makeUser>>;

  beforeAll(async () => {
    await resetDb();
    admin = await makeUser(Role.ADMIN);
    auditor = await makeUser(Role.AUDITOR);
    emp = await makeUser(Role.EMPLOYEE);
    other = await makeUser(Role.EMPLOYEE);
    await makeCatalog();
  });

  describe('5.1 QR ve etiket', () => {
    it('QR PNG ve etiket PDF üretilir; çalışan erişemez', async () => {
      const a = await makeAsset(admin.auth);
      const qr = await binary(api().get(`/api/v1/assets/${a.id}/qr`).set(admin.auth));
      expect(qr.status).toBe(200);
      expect(qr.headers['content-type']).toBe('image/png');
      expect((qr.body as Buffer).subarray(1, 4).toString()).toBe('PNG');

      const b = await makeAsset(admin.auth);
      const pdf = await binary(
        api().get(`/api/v1/assets/labels/pdf?ids=${a.id},${b.id}`).set(admin.auth)
      );
      expect(pdf.status).toBe(200);
      expect((pdf.body as Buffer).subarray(0, 4).toString()).toBe('%PDF');

      expect((await api().get(`/api/v1/assets/${a.id}/qr`).set(emp.auth)).status).toBe(403);
      expect((await api().get('/api/v1/assets/labels/pdf?ids=abc').set(admin.auth)).status).toBe(
        400
      );
    });
  });

  describe('5.2 İçe / dışa aktarma', () => {
    async function xlsx(rows: (string | Date)[][]) {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Cihazlar');
      ws.addRow([
        'Cihaz Adı',
        'Marka',
        'Model',
        'Seri No',
        'Kategori',
        'Lokasyon',
        'Satın Alma Tarihi',
        'Garanti Bitiş Tarihi',
        'Notlar',
      ]);
      rows.forEach((r) => ws.addRow(r));
      return Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer);
    }

    it('şablon indirilir', async () => {
      const res = await binary(api().get('/api/v1/assets/import/template').set(admin.auth));
      expect(res.status).toBe(200);
      expect(res.headers['content-disposition']).toContain('.xlsx');
    });

    it('önizleme hataları satır satır raporlar ve hiçbir şey kaydetmez', async () => {
      await makeAsset(admin.auth, { serialNumber: 'VAR-OLAN' });
      const before = await prisma.asset.count();
      const file = await xlsx([
        ['Laptop A', 'Dell', '5540', 'IMP-1', 'Laptop', 'Merkez', '15.01.2025', '15.01.2028', ''],
        ['Laptop B', 'Dell', '5540', 'VAR-OLAN', 'Laptop', 'Merkez', '', '', ''],
        ['Laptop C', 'Dell', '5540', 'IMP-1', 'Laptop', 'Merkez', '', '', ''],
        ['', 'Dell', '5540', 'IMP-2', 'Laptop', 'Merkez', '', '', ''],
        ['Laptop E', 'Dell', '5540', 'IMP-3', 'Olmayan', 'Merkez', '', '', ''],
        ['Laptop F', 'Dell', '5540', 'IMP-4', 'Laptop', 'Merkez', '32.13.2025', '', ''],
      ]);
      const res = await api()
        .post('/api/v1/assets/import?dryRun=true')
        .set(admin.auth)
        .attach('file', file, 'cihaz.xlsx');
      expect(res.status).toBe(200);
      expect(res.body.validRows).toBe(1);
      expect(res.body.errors.map((e: { row: number }) => e.row)).toEqual([3, 4, 5, 6, 7]);
      expect(await prisma.asset.count()).toBe(before);

      // Hata varken gerçek içe aktarma da hiçbir şey yazmaz
      const commit = await api()
        .post('/api/v1/assets/import?dryRun=false')
        .set(admin.auth)
        .attach('file', file, 'cihaz.xlsx');
      expect(commit.status).toBe(400);
      expect(await prisma.asset.count()).toBe(before);
    });

    it('geçerli dosya tek işlemde aktarılır; eksik kategori istenirse oluşturulur', async () => {
      const file = await xlsx([
        [
          'Monitör 1',
          'LG',
          '27UL',
          'MON-1',
          'Monitörler',
          'Merkez',
          new Date('2025-02-01'),
          new Date('2027-02-01'),
          'Not',
        ],
        ['Monitör 2', 'LG', '27UL', 'MON-2', 'monitörler', 'Merkez', '', '', ''],
      ]);
      const res = await api()
        .post('/api/v1/assets/import?dryRun=false&createMissing=true')
        .set(admin.auth)
        .attach('file', file, 'cihaz.xlsx');
      expect(res.status).toBe(201);
      expect(res.body.imported).toBe(2);
      expect(res.body.newCategories).toEqual(['Monitörler']);
      const m1 = await prisma.asset.findFirstOrThrow({
        where: { serialNumber: 'MON-1' },
        include: { category: true },
      });
      expect(m1.category.name).toBe('Monitörler');
      expect(m1.warrantyEndDate?.toISOString().slice(0, 10)).toBe('2027-02-01');
      expect(m1.assetTag).toMatch(/^IT-\d{6}$/);
      expect(await prisma.auditLog.count({ where: { action: 'IMPORT' } })).toBe(1);
    });

    it('CSV (noktalı virgül, BOM) içe aktarılır', async () => {
      const csv =
        '﻿Cihaz Adı;Marka;Model;Seri No;Kategori;Lokasyon;Satın Alma Tarihi\nTelefon;Apple;iPhone 15;CSV-1;Laptop;Merkez;01.03.2025\n';
      const res = await api()
        .post('/api/v1/assets/import?dryRun=false')
        .set(admin.auth)
        .attach('file', Buffer.from(csv), 'liste.csv');
      expect(res.status).toBe(201);
      const a = await prisma.asset.findFirstOrThrow({ where: { serialNumber: 'CSV-1' } });
      expect(a.purchaseDate?.toISOString().slice(0, 10)).toBe('2025-03-01');
    });

    it('dışa aktarma filtreleri uygular; denetçi indirebilir, çalışan indiremez', async () => {
      const res = await binary(api().get('/api/v1/assets/export?q=MON').set(auditor.auth));
      expect(res.status).toBe(200);
      const wb = new ExcelJS.Workbook();
      await wb.xlsx.load(res.body as unknown as ArrayBuffer);
      const ws = wb.worksheets[0];
      expect(ws.rowCount).toBe(3); // başlık + 2 monitör
      expect(ws.getRow(1).getCell(1).value).toBe('Etiket');

      const csv = await api().get('/api/v1/assets/export?format=csv').set(admin.auth);
      expect(csv.headers['content-type']).toContain('text/csv');
      expect((await api().get('/api/v1/assets/export').set(emp.auth)).status).toBe(403);
    });

    it('yanlış dosya türü reddedilir', async () => {
      const res = await api()
        .post('/api/v1/assets/import')
        .set(admin.auth)
        .attach('file', Buffer.from('x'), 'virus.exe');
      expect(res.status).toBe(400);
    });
  });

  describe('5.3 Garanti takibi', () => {
    it('dashboard süresi geçmiş ve yaklaşan garantileri gösterir; liste filtrelenir', async () => {
      const soon = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);
      const past = new Date(Date.now() - 10 * 86_400_000).toISOString().slice(0, 10);
      const s = await makeAsset(admin.auth, { warrantyEndDate: soon });
      await makeAsset(admin.auth, { warrantyEndDate: past });
      const dash = await api().get('/api/v1/dashboard').set(admin.auth);
      expect(dash.body.warranty.expired).toBeGreaterThanOrEqual(1);
      expect(dash.body.warranty.expiringSoon.map((a: { id: number }) => a.id)).toContain(s.id);
      const list = await api().get('/api/v1/assets?warrantyWithinDays=30').set(admin.auth);
      expect(list.body.data.map((a: { id: number }) => a.id)).toContain(s.id);
    });
  });

  describe('5.4 Bakım / arıza', () => {
    it('bakım açılınca cihaz bakımda olur, zimmetlenemez; kapatılınca sonuç durumuna geçer', async () => {
      const a = await makeAsset(admin.auth);
      const open = await api()
        .post(`/api/v1/assets/${a.id}/maintenance`)
        .set(admin.auth)
        .send({ type: 'REPAIR', title: 'Ekran değişimi', vendor: 'Servis A' });
      expect(open.status).toBe(201);
      expect((await prisma.asset.findUniqueOrThrow({ where: { id: a.id } })).status).toBe(
        'UNDER_MAINTENANCE'
      );

      expect(
        (
          await api()
            .post(`/api/v1/assets/${a.id}/maintenance`)
            .set(admin.auth)
            .send({ type: 'REPAIR', title: 'x2' })
        ).status
      ).toBe(409);
      expect(
        (
          await api()
            .post(`/api/v1/assets/${a.id}/assign`)
            .set(admin.auth)
            .field('userId', String(emp.user.id))
        ).status
      ).toBe(409);
      expect(
        (await api().put(`/api/v1/assets/${a.id}`).set(admin.auth).field({ status: 'IN_STORAGE' }))
          .status
      ).toBe(409);
      expect((await api().delete(`/api/v1/assets/${a.id}`).set(admin.auth)).status).toBe(409);

      const done = await api()
        .post(`/api/v1/maintenance/${open.body.id}/complete`)
        .set(admin.auth)
        .send({ resultStatus: 'IN_STORAGE', cost: '1250.50' });
      expect(done.status).toBe(200);
      expect(done.body.status).toBe('COMPLETED');
      expect(done.body.cost).toBe('1250.5');
      expect((await prisma.asset.findUniqueOrThrow({ where: { id: a.id } })).status).toBe(
        'IN_STORAGE'
      );
      expect(
        (await api().post(`/api/v1/maintenance/${open.body.id}/cancel`).set(admin.auth)).status
      ).toBe(409);

      const hist = await api().get(`/api/v1/assets/${a.id}/maintenance`).set(auditor.auth);
      expect(hist.body).toHaveLength(1);
    });

    it('iptal edilen bakım cihazı önceki durumuna döndürür; zimmetli cihaz bakıma alınamaz', async () => {
      const a = await makeAsset(admin.auth);
      await api().put(`/api/v1/assets/${a.id}`).set(admin.auth).field({ status: 'FAULTY' });
      const open = await api()
        .post(`/api/v1/assets/${a.id}/maintenance`)
        .set(admin.auth)
        .send({ type: 'INSPECTION', title: 'Kontrol' });
      await api().post(`/api/v1/maintenance/${open.body.id}/cancel`).set(admin.auth);
      expect((await prisma.asset.findUniqueOrThrow({ where: { id: a.id } })).status).toBe('FAULTY');

      const b = await makeAsset(admin.auth);
      await api()
        .post(`/api/v1/assets/${b.id}/assign`)
        .set(admin.auth)
        .field('userId', String(emp.user.id));
      expect(
        (
          await api()
            .post(`/api/v1/assets/${b.id}/maintenance`)
            .set(admin.auth)
            .send({ type: 'REPAIR', title: 'Arıza' })
        ).status
      ).toBe(409);
      expect(
        (
          await api()
            .post(`/api/v1/assets/${b.id}/maintenance`)
            .set(auditor.auth)
            .send({ type: 'REPAIR', title: 'Arıza' })
        ).status
      ).toBe(403);
    });

    it('bakım listesi filtrelenir', async () => {
      const res = await api().get('/api/v1/maintenance?status=COMPLETED').set(admin.auth);
      expect(res.status).toBe(200);
      expect(res.body.data.every((m: { status: string }) => m.status === 'COMPLETED')).toBe(true);
    });
  });

  describe('5.5 Zimmet kabulü', () => {
    it("yalnızca zimmetin sahibi bir kez kabul edebilir; PDF ve audit'e yansır", async () => {
      const a = await makeAsset(admin.auth);
      await api()
        .post(`/api/v1/assets/${a.id}/assign`)
        .set(admin.auth)
        .field('userId', String(emp.user.id));
      const z = await prisma.assetAssignment.findFirstOrThrow({ where: { assetId: a.id } });

      expect((await api().post(`/api/v1/assignments/${z.id}/accept`).set(other.auth)).status).toBe(
        404
      );
      expect((await api().post(`/api/v1/assignments/${z.id}/accept`).set(admin.auth)).status).toBe(
        404
      );
      const ok = await api().post(`/api/v1/assignments/${z.id}/accept`).set(emp.auth);
      expect(ok.status).toBe(200);
      expect((await api().post(`/api/v1/assignments/${z.id}/accept`).set(emp.auth)).status).toBe(
        409
      );

      const db = await prisma.assetAssignment.findUniqueOrThrow({ where: { id: z.id } });
      expect(db.acceptedAt).not.toBeNull();
      expect(db.acceptedIp).toBeTruthy();
      expect(
        await prisma.auditLog.count({ where: { action: 'ACCEPT', actorId: emp.user.id } })
      ).toBe(1);

      const mine = await api().get('/api/v1/assignments/mine').set(emp.auth);
      expect(mine.body.find((m: { id: number }) => m.id === z.id).acceptedAt).toBeTruthy();

      await api().post(`/api/v1/assets/${a.id}/return`).set(admin.auth).send({});
      const b = await makeAsset(admin.auth);
      await api()
        .post(`/api/v1/assets/${b.id}/assign`)
        .set(admin.auth)
        .field('userId', String(emp.user.id));
      const z2 = await prisma.assetAssignment.findFirstOrThrow({ where: { assetId: b.id } });
      await api().post(`/api/v1/assets/${b.id}/return`).set(admin.auth).send({});
      expect((await api().post(`/api/v1/assignments/${z2.id}/accept`).set(emp.auth)).status).toBe(
        409
      );
    });
  });
});
