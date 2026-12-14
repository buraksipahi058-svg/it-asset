import { Router } from 'express';
import { prisma } from '../../lib/prisma';
import { ctxOf, parseId } from '../../lib/http';
import { conflict, notFound } from '../../lib/errors';
import { audit } from '../../lib/audit';
import { AuditAction } from '@prisma/client';
import { escapeHtml, formatDateTr } from '../../lib/html';
import { htmlToPdf, pdfBaseStyle } from '../../lib/pdf';
import { seesAll } from '../../lib/permissions';
import { signAll } from '../../lib/files';
import { authorize } from '../../middleware/auth';
import { doc } from '../../openapi/registry';
import { statusLabel } from './labels';

export const assignmentsRouter = Router();

doc({
  method: 'get',
  path: '/assignments/mine',
  tag: 'Zimmet',
  summary: 'Üzerimdeki açık zimmetler (self-servis)',
});
assignmentsRouter.get('/mine', async (req, res) => {
  const rows = await prisma.assetAssignment.findMany({
    where: { userId: req.user!.id, returnedAt: null, asset: { deletedAt: null } },
    orderBy: { assignedAt: 'desc' },
    include: {
      asset: {
        include: { category: { select: { name: true } }, location: { select: { name: true } } },
      },
      assignedBy: { select: { name: true } },
    },
  });
  res.json(
    rows.map((r) => ({
      ...r,
      conditionPhoto: signAll(r.conditionPhoto),
      asset: { ...r.asset, mainPhoto: signAll(r.asset.mainPhoto), conditionVerificationPhoto: [] },
    }))
  );
});

doc({
  method: 'post',
  path: '/assignments/:id/accept',
  tag: 'Zimmet',
  summary: 'Çalışan zimmeti elektronik olarak kabul eder ("teslim aldım")',
});
assignmentsRouter.post('/:id/accept', async (req, res) => {
  const id = parseId(req);
  const ctx = ctxOf(req);
  const result = await prisma.$transaction(async (tx) => {
    // Yalnızca zimmetin sahibi kendi açık zimmetini kabul edebilir
    const a = await tx.assetAssignment.findFirst({ where: { id, userId: ctx.actorId } });
    if (!a) throw notFound('Zimmet kaydı bulunamadı.');
    if (a.returnedAt) throw conflict('İade edilmiş zimmet kabul edilemez.');
    if (a.acceptedAt) throw conflict('Bu zimmeti zaten kabul ettiniz.');
    const updated = await tx.assetAssignment.update({
      where: { id },
      data: { acceptedAt: new Date(), acceptedIp: ctx.ip ?? null },
    });
    await audit(tx, ctx, {
      entityType: 'Asset',
      entityId: a.assetId,
      action: AuditAction.ACCEPT,
      after: { assignmentId: id, acceptedAt: updated.acceptedAt },
    });
    return updated;
  });
  res.json({ message: 'Zimmet kabul edildi.', acceptedAt: result.acceptedAt });
});

doc({
  method: 'get',
  path: '/assignments/:id/pdf',
  tag: 'Zimmet',
  summary: 'Zimmet tutanağı PDF',
  binary: 'application/pdf',
});
assignmentsRouter.get('/:id/pdf', authorize('assets:read'), async (req, res) => {
  const id = parseId(req);
  const ctx = ctxOf(req);
  const a = await prisma.assetAssignment.findFirst({
    // Çalışan yalnızca kendi tutanağını indirebilir
    where: { id, ...(seesAll(ctx.role) ? {} : { userId: ctx.actorId }) },
    include: {
      user: true,
      assignedBy: { select: { name: true } },
      returnedBy: { select: { name: true } },
      asset: { include: { category: true, location: true } },
    },
  });
  if (!a) throw notFound('Zimmet kaydı bulunamadı.');

  const e = escapeHtml;
  const row = (label: string, value: unknown) =>
    `<tr><td class="label">${e(label)}</td><td>${e(value ?? '-')}</td></tr>`;
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="UTF-8"><style>${pdfBaseStyle}</style></head><body>
    <div class="meta"><span>Zimmet No: ${e(a.id)}</span><span>Tarih: ${e(formatDateTr(a.assignedAt))}</span></div>
    <h1>PERSONEL ZİMMET TUTANAĞI</h1>
    <div class="section">MALZEME BİLGİLERİ</div>
    <table>
      ${row('Demirbaş Etiketi', a.asset.assetTag)}
      ${row('Cinsi', a.asset.category?.name)}
      ${row('Donanım Adı', a.asset.name)}
      ${row('Marka / Model', `${a.asset.brand} ${a.asset.model}`)}
      ${row('Seri No', a.asset.serialNumber)}
      ${row('Lokasyon', a.asset.location?.name)}
    </table>
    <div class="section">TESLİM ALAN PERSONEL</div>
    <table>
      ${row('Ad Soyad', a.user.name)}
      ${row('E-posta', a.user.email)}
      ${row('Departman', a.user.department)}
      ${row('Durum', a.returnedAt ? 'İADE EDİLDİ' : 'ZİMMETLİ')}
      ${a.returnedAt ? row('İade Tarihi', formatDateTr(a.returnedAt)) : ''}
      ${a.notes ? row('Not', a.notes) : ''}
    </table>
    <div class="text">Yukarıda bilgileri yer alan malzemeyi eksiksiz ve çalışır durumda teslim aldım.
      Kullanım süresince kullanıcı kaynaklı hasarlardan ve şirketin bilgi güvenliği politikalarına uymaktan
      sorumlu olduğumu kabul ederim.</div>
    <div class="note">* Teslim anı durum fotoğrafı: ${a.conditionPhoto.length ? `${a.conditionPhoto.length} adet sistemde kayıtlı.` : 'sistemde kayıtlı değil.'}</div>
    <div class="sigs">
      <div class="sig"><p>Teslim Eden</p><div class="sig-line">${e(a.assignedBy?.name ?? 'Ad Soyad')}</div><p>İmza</p></div>
      <div class="sig"><p>Teslim Alan</p><div class="sig-line">${e(a.user.name)}</div><p>İmza</p></div>
    </div>
    <div class="note">Cihaz durumu: ${e(statusLabel[a.asset.status])}</div>
    ${a.acceptedAt ? `<div class="note"><b>Elektronik kabul:</b> ${e(a.user.name)} bu zimmeti ${e(formatDateTr(a.acceptedAt))} tarihinde sistem üzerinden onaylamıştır.</div>` : ''}
  </body></html>`;

  const pdf = await htmlToPdf(html);
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="zimmet-${a.asset.assetTag}-${a.id}.pdf"`,
    'Content-Length': String(pdf.length),
  });
  res.send(pdf);
});
