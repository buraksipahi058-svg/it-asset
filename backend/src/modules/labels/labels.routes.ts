import { Router } from 'express';
import QRCode from 'qrcode';
import { z } from 'zod';
import { env } from '../../config/env';
import { prisma } from '../../lib/prisma';
import { badRequest, notFound } from '../../lib/errors';
import { escapeHtml } from '../../lib/html';
import { htmlToPdf } from '../../lib/pdf';
import { parseId } from '../../lib/http';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';

/** QR kod ve etiket basımı. QR, cihazın uygulamadaki detay sayfasını açar. */
export const labelsRouter = Router();

const assetUrl = (id: number) => `${env.PUBLIC_APP_URL.replace(/\/$/, '')}/assets/${id}`;

doc({
  method: 'get',
  path: '/assets/:id/qr',
  tag: 'Etiket',
  summary: 'Cihaz QR kodu (PNG)',
  binary: 'image/png',
});
labelsRouter.get('/:id/qr', authorize('assets:write'), async (req, res) => {
  const id = parseId(req);
  const asset = await prisma.asset.findFirst({
    where: { id, deletedAt: null },
    select: { id: true, assetTag: true },
  });
  if (!asset) throw notFound('Cihaz bulunamadı.');
  const png = await QRCode.toBuffer(assetUrl(asset.id), {
    width: 512,
    margin: 1,
    errorCorrectionLevel: 'M',
  });
  res.set({
    'Content-Type': 'image/png',
    'Content-Disposition': `inline; filename="${asset.assetTag}-qr.png"`,
  });
  res.send(png);
});

const labelsQuery = z.object({
  ids: z
    .string({ message: 'Etiketi basılacak cihazları seçin.' })
    .transform((v) => v.split(',').map(Number))
    .pipe(
      z
        .array(z.number().int().positive())
        .min(1)
        .max(200, 'Tek seferde en fazla 200 etiket basılabilir.')
    ),
});

doc({
  method: 'get',
  path: '/assets/labels/pdf',
  tag: 'Etiket',
  summary: 'Seçili cihazlar için etiket sayfası (A4, 3x8)',
  query: labelsQuery,
  binary: 'application/pdf',
});
labelsRouter.get('/labels/pdf', authorize('assets:write'), async (req, res) => {
  const { ids } = labelsQuery.parse(req.query);
  const assets = await prisma.asset.findMany({
    where: { id: { in: ids }, deletedAt: null },
    include: { location: { select: { name: true } } },
    orderBy: { assetTag: 'asc' },
  });
  if (!assets.length) throw badRequest('Seçilen cihazlar bulunamadı.');

  const e = escapeHtml;
  const labels = await Promise.all(
    assets.map(async (a) => {
      const qr = await QRCode.toDataURL(assetUrl(a.id), {
        margin: 0,
        width: 220,
        errorCorrectionLevel: 'M',
      });
      return `<div class="label">
        <img src="${qr}" alt="">
        <div class="info">
          <div class="tag">${e(a.assetTag)}</div>
          <div class="name">${e(a.name)}</div>
          <div class="small">SN: ${e(a.serialNumber)}</div>
          <div class="small">${e(a.location.name)}</div>
        </div>
      </div>`;
    })
  );

  // Standart 3x8 etiket kağıdı (63.5 x 33.9 mm)
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><style>
    @page { size: A4; margin: 13mm 7mm; }
    body { margin: 0; font-family: 'DejaVu Sans', Arial, sans-serif; }
    .sheet { display: grid; grid-template-columns: repeat(3, 63.5mm); grid-auto-rows: 33.9mm; column-gap: 2.5mm; }
    .label { display: flex; align-items: center; gap: 2mm; padding: 2mm; box-sizing: border-box; overflow: hidden; border: 0.2mm dashed #ccc; }
    .label img { width: 26mm; height: 26mm; flex: none; }
    .info { min-width: 0; }
    .tag { font-weight: bold; font-size: 11pt; letter-spacing: .3px; }
    .name { font-size: 8pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .small { font-size: 7pt; color: #444; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  </style></head><body><div class="sheet">${labels.join('')}</div></body></html>`;

  const pdf = await htmlToPdf(html);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="etiketler.pdf"`,
    'Content-Length': String(pdf.length),
  });
  res.send(pdf);
});
