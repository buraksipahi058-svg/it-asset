import { Readable } from 'node:stream';
import { Router } from 'express';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { AuditAction } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { audit } from '../../lib/audit';
import { badRequest } from '../../lib/errors';
import { ctxOf } from '../../lib/http';
import { authorize } from '../../middleware/auth';
import { spreadsheetUpload } from '../../middleware/upload';
import { doc } from '../../openapi/registry';
import { assetListQuery } from '../assets/asset.schemas';
import { buildAssetWhere, createAsset } from '../assets/asset.service';
import { statusLabel } from '../assignments/labels';

/** Cihazların Excel/CSV ile toplu içe ve dışa aktarımı */
export const transferRouter = Router();

const MAX_EXPORT = 10_000;
const MAX_IMPORT = 2_000;

/** Şablondaki sütunlar: başlık (Türkçe) → alan */
const columns = [
  { header: 'Cihaz Adı', key: 'name', width: 28 },
  { header: 'Marka', key: 'brand', width: 16 },
  { header: 'Model', key: 'model', width: 20 },
  { header: 'Seri No', key: 'serialNumber', width: 20 },
  { header: 'Kategori', key: 'category', width: 20 },
  { header: 'Lokasyon', key: 'location', width: 20 },
  { header: 'Satın Alma Tarihi', key: 'purchaseDate', width: 16 },
  { header: 'Garanti Bitiş Tarihi', key: 'warrantyEndDate', width: 18 },
  { header: 'Notlar', key: 'notes', width: 30 },
] as const;

const exportColumns = [
  { header: 'Etiket', key: 'assetTag', width: 12 },
  ...columns,
  { header: 'Durum', key: 'status', width: 14 },
  { header: 'Zimmetli Kişi', key: 'assignedUser', width: 22 },
  { header: 'Zimmetli E-posta', key: 'assignedEmail', width: 26 },
];

// ---------- Dışa aktarma ----------
const exportQuery = assetListQuery.extend({ format: z.enum(['xlsx', 'csv']).default('xlsx') });

doc({
  method: 'get',
  path: '/assets/export',
  tag: 'İçe/Dışa Aktarma',
  summary: 'Cihaz listesini Excel/CSV olarak indir (liste filtreleri geçerli)',
  query: exportQuery,
  binary: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
});
transferRouter.get('/export', authorize('assets:export'), async (req, res) => {
  const q = exportQuery.parse(req.query);
  const assets = await prisma.asset.findMany({
    where: buildAssetWhere(q, ctxOf(req)),
    include: {
      category: true,
      location: true,
      assignedUser: { select: { name: true, email: true } },
    },
    orderBy: { [q.sort]: q.order },
    take: MAX_EXPORT,
  });

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Cihazlar');
  ws.columns = exportColumns.map((c) => ({ ...c }));
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  for (const a of assets) {
    ws.addRow({
      assetTag: a.assetTag,
      name: a.name,
      brand: a.brand,
      model: a.model,
      serialNumber: a.serialNumber,
      category: a.category.name,
      location: a.location.name,
      purchaseDate: a.purchaseDate ?? undefined,
      warrantyEndDate: a.warrantyEndDate ?? undefined,
      notes: a.notes ?? '',
      status: statusLabel[a.status],
      assignedUser: a.assignedUser?.name ?? '',
      assignedEmail: a.assignedUser?.email ?? '',
    });
  }
  ws.getColumn('purchaseDate').numFmt = 'dd.mm.yyyy';
  ws.getColumn('warrantyEndDate').numFmt = 'dd.mm.yyyy';

  const stamp = new Date().toISOString().slice(0, 10);
  if (q.format === 'csv') {
    res.set({
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="cihazlar-${stamp}.csv"`,
    });
    const buf = await wb.csv.writeBuffer({ formatterOptions: { delimiter: ';' } });
    // BOM: Excel'in Türkçe karakterleri doğru açması için
    res.send(Buffer.concat([Buffer.from('\uFEFF'), Buffer.from(buf as ArrayBuffer)]));
    return;
  }
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': `attachment; filename="cihazlar-${stamp}.xlsx"`,
  });
  res.send(Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer));
});

// ---------- Şablon ----------
doc({
  method: 'get',
  path: '/assets/import/template',
  tag: 'İçe/Dışa Aktarma',
  summary: 'İçe aktarma şablonu (xlsx)',
  binary: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
});
transferRouter.get('/import/template', authorize('assets:write'), async (_req, res) => {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Cihazlar');
  ws.columns = columns.map((c) => ({ ...c }));
  ws.getRow(1).font = { bold: true };
  ws.addRow({
    name: 'Dizüstü Bilgisayar',
    brand: 'Dell',
    model: 'Latitude 5540',
    serialNumber: 'ORNEK-123',
    category: 'Dizüstü Bilgisayar',
    location: 'Merkez Ofis',
    purchaseDate: new Date('2025-01-15'),
    warrantyEndDate: new Date('2028-01-15'),
    notes: 'Bu örnek satırı silin',
  });
  ws.getColumn('purchaseDate').numFmt = 'dd.mm.yyyy';
  ws.getColumn('warrantyEndDate').numFmt = 'dd.mm.yyyy';
  res.set({
    'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'Content-Disposition': 'attachment; filename="cihaz-ice-aktarma-sablonu.xlsx"',
  });
  res.send(Buffer.from((await wb.xlsx.writeBuffer()) as ArrayBuffer));
});

// ---------- İçe aktarma ----------
/** "15.01.2025", "2025-01-15" veya Excel tarih hücresini Date'e çevirir */
function parseDate(v: unknown): Date | null | 'invalid' {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'invalid' : v;
  const s = String(v).trim();
  const tr = /^(\d{1,2})[./](\d{1,2})[./](\d{4})$/.exec(s);
  if (tr) {
    const [day, month, year] = [+tr[1], +tr[2], +tr[3]];
    const d = new Date(Date.UTC(year, month - 1, day));
    // 32.13.2025 gibi taşan tarihleri reddet
    return d.getUTCDate() === day && d.getUTCMonth() === month - 1 ? d : 'invalid';
  }
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? 'invalid' : d;
}

function cellText(v: ExcelJS.CellValue): unknown {
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('text' in v) return v.text; // hyperlink / rich text
    if ('result' in v) return v.result; // formül
    if ('richText' in v) return v.richText.map((r) => r.text).join('');
  }
  return typeof v === 'string' ? v.trim() : v;
}

const rowSchema = z.object({
  name: z.string().min(1, 'Cihaz adı boş').max(150),
  brand: z.string().min(1, 'Marka boş').max(100),
  model: z.string().min(1, 'Model boş').max(100),
  serialNumber: z.string().min(1, 'Seri no boş').max(100),
  category: z.string().min(1, 'Kategori boş'),
  location: z.string().min(1, 'Lokasyon boş'),
  notes: z.string().max(2000).optional(),
});

type RowError = { row: number; message: string };

const importQuery = z.object({
  /** true: yalnızca doğrula, kaydetme (önizleme) */
  dryRun: z.enum(['true', 'false']).default('true'),
  /** true: olmayan kategori/lokasyonu oluştur */
  createMissing: z.enum(['true', 'false']).default('false'),
});

doc({
  method: 'post',
  path: '/assets/import',
  tag: 'İçe/Dışa Aktarma',
  summary: 'Excel/CSV ile toplu cihaz ekle (önce dryRun=true ile doğrulayın; hepsi ya da hiçbiri)',
  query: importQuery,
  multipart: z.object({ file: z.string().openapi({ format: 'binary' }) }),
});
transferRouter.post('/import', authorize('assets:write'), spreadsheetUpload, async (req, res) => {
  const opts = importQuery.parse(req.query);
  const file = req.file;
  if (!file) throw badRequest('Dosya seçin (.xlsx veya .csv).');

  const wb = new ExcelJS.Workbook();
  try {
    if (/\.csv$/i.test(file.originalname)) {
      const text = file.buffer.toString('utf8').replace(/^\uFEFF/, '');
      const delimiter = (text.split('\n')[0].match(/;/g)?.length ?? 0) > 0 ? ';' : ',';
      await wb.csv.read(Readable.from([text]), { parserOptions: { delimiter } });
    } else {
      await wb.xlsx.load(file.buffer as unknown as ArrayBuffer);
    }
  } catch {
    throw badRequest('Dosya okunamadı. Şablondaki biçimi kullanın.');
  }
  const ws = wb.worksheets[0];
  if (!ws || ws.rowCount < 2) throw badRequest('Dosyada veri satırı yok.');

  // Başlık satırından sütun eşleştirme (sıra önemli değil, büyük/küçük harf duyarsız)
  const headerMap = new Map<number, string>();
  ws.getRow(1).eachCell((cell, col) => {
    const h = String(cellText(cell.value) ?? '')
      .trim()
      .toLocaleLowerCase('tr');
    const c = columns.find(
      (x) => x.header.toLocaleLowerCase('tr') === h || x.key.toLowerCase() === h
    );
    if (c) headerMap.set(col, c.key);
  });
  const missing = columns.filter(
    (c) =>
      !['purchaseDate', 'warrantyEndDate', 'notes'].includes(c.key) &&
      ![...headerMap.values()].includes(c.key)
  );
  if (missing.length)
    throw badRequest(`Eksik sütun(lar): ${missing.map((m) => m.header).join(', ')}`);

  const errors: RowError[] = [];
  const rows: {
    row: number;
    data: z.infer<typeof rowSchema> & { purchaseDate: Date | null; warrantyEndDate: Date | null };
  }[] = [];
  const seenSerials = new Map<string, number>();

  for (let r = 2; r <= ws.rowCount; r++) {
    const raw: Record<string, unknown> = {};
    ws.getRow(r).eachCell({ includeEmpty: false }, (cell, col) => {
      const key = headerMap.get(col);
      if (key) raw[key] = cellText(cell.value);
    });
    if (Object.values(raw).every((v) => v === undefined || v === null || v === '')) continue; // boş satır

    const asText = Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [
        k,
        v instanceof Date || v == null ? v : String(v).trim(),
      ])
    );
    const parsed = rowSchema.safeParse(asText);
    if (!parsed.success) {
      errors.push({ row: r, message: parsed.error.issues.map((i) => i.message).join(', ') });
      continue;
    }
    const purchaseDate = parseDate(raw.purchaseDate);
    const warrantyEndDate = parseDate(raw.warrantyEndDate);
    if (purchaseDate === 'invalid' || warrantyEndDate === 'invalid') {
      errors.push({ row: r, message: 'Tarih biçimi geçersiz (GG.AA.YYYY kullanın)' });
      continue;
    }
    const serialKey = parsed.data.serialNumber.toLowerCase();
    if (seenSerials.has(serialKey)) {
      errors.push({
        row: r,
        message: `Seri no dosyada tekrar ediyor (satır ${seenSerials.get(serialKey)})`,
      });
      continue;
    }
    seenSerials.set(serialKey, r);
    rows.push({ row: r, data: { ...parsed.data, purchaseDate, warrantyEndDate } });
  }
  if (rows.length + errors.length > MAX_IMPORT)
    throw badRequest(`Tek seferde en fazla ${MAX_IMPORT} satır aktarılabilir.`);

  const parseErrorCount = errors.length;

  // Veritabanındaki mevcut seri numaraları
  const existing = await prisma.asset.findMany({
    where: { serialNumber: { in: rows.map((r) => r.data.serialNumber), mode: 'insensitive' } },
    select: { serialNumber: true },
  });
  const existingSet = new Set(existing.map((e) => e.serialNumber.toLowerCase()));

  // Kategori / lokasyon eşleştirme (isimle, büyük/küçük harf duyarsız)
  const [cats, locs] = await Promise.all([
    prisma.category.findMany({ where: { deletedAt: null } }),
    prisma.location.findMany({ where: { deletedAt: null } }),
  ]);
  const norm = (s: string) => s.trim().toLocaleLowerCase('tr');
  const catByName = new Map(cats.map((c) => [norm(c.name), c.id]));
  const locByName = new Map(locs.map((l) => [norm(l.name), l.id]));
  // Anahtar: normalize ad, değer: dosyada ilk görülen yazım
  const newCats = new Map<string, string>();
  const newLocs = new Map<string, string>();
  const createMissing = opts.createMissing === 'true';

  const valid = rows.filter(({ row, data }) => {
    const problems: string[] = [];
    if (existingSet.has(data.serialNumber.toLowerCase()))
      problems.push('Seri no sistemde zaten kayıtlı');
    if (!catByName.has(norm(data.category))) {
      if (createMissing) {
        if (!newCats.has(norm(data.category)))
          newCats.set(norm(data.category), data.category.trim());
      } else problems.push(`Kategori bulunamadı: "${data.category}"`);
    }
    if (!locByName.has(norm(data.location))) {
      if (createMissing) {
        if (!newLocs.has(norm(data.location)))
          newLocs.set(norm(data.location), data.location.trim());
      } else problems.push(`Lokasyon bulunamadı: "${data.location}"`);
    }
    if (problems.length) errors.push({ row, message: problems.join(', ') });
    return problems.length === 0;
  });
  errors.sort((a, b) => a.row - b.row);

  const summary = {
    totalRows: rows.length + parseErrorCount,
    validRows: valid.length,
    errors,
    newCategories: [...newCats.values()],
    newLocations: [...newLocs.values()],
  };

  if (opts.dryRun === 'true' || errors.length > 0) {
    // Hata varsa hiçbir şey kaydedilmez (hepsi ya da hiçbiri)
    return res
      .status(errors.length && opts.dryRun !== 'true' ? 400 : 200)
      .json({ ...summary, imported: 0, dryRun: opts.dryRun === 'true' });
  }

  const ctx = ctxOf(req);
  const created = await prisma.$transaction(
    async (tx) => {
      for (const name of newCats.values()) {
        const c = await tx.category.create({ data: { name } });
        catByName.set(norm(name), c.id);
        await audit(tx, ctx, {
          entityType: 'Category',
          entityId: c.id,
          action: AuditAction.CREATE,
          after: { name, via: 'import' },
        });
      }
      for (const name of newLocs.values()) {
        const l = await tx.location.create({ data: { name } });
        locByName.set(norm(name), l.id);
        await audit(tx, ctx, {
          entityType: 'Location',
          entityId: l.id,
          action: AuditAction.CREATE,
          after: { name, via: 'import' },
        });
      }
      const ids: number[] = [];
      for (const { data } of valid) {
        const a = await createAsset(
          {
            name: data.name,
            brand: data.brand,
            model: data.model,
            serialNumber: data.serialNumber,
            notes: data.notes || null,
            purchaseDate: data.purchaseDate,
            warrantyEndDate: data.warrantyEndDate,
            categoryId: catByName.get(norm(data.category))!,
            locationId: locByName.get(norm(data.location))!,
          },
          [],
          ctx,
          tx
        );
        ids.push(a.id);
      }
      await audit(tx, ctx, {
        entityType: 'Asset',
        entityId: 0,
        action: AuditAction.IMPORT,
        after: {
          file: file.originalname,
          count: ids.length,
          firstId: ids[0],
          lastId: ids[ids.length - 1],
        },
      });
      return ids;
    },
    { timeout: 120_000 }
  );

  res.status(201).json({ ...summary, imported: created.length, dryRun: false });
});
