import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { ctxOf, parseId } from '../../lib/http';
import { authorize } from '../../middleware/auth';
import { uploadedNames, uploadImages } from '../../middleware/upload';
import { doc } from '../../openapi/registry';
import { assignAssetTx, returnAssetTx } from '../assignments/assignment.service';
import {
  assetCreateBody,
  assetListQuery,
  assetUpdateBody,
  assignBody,
  returnBody,
} from './asset.schemas';
import * as service from './asset.service';

export const assetsRouter = Router();

const photoField = z.array(z.string().openapi({ format: 'binary' })).optional();

doc({
  method: 'get',
  path: '/assets',
  tag: 'Cihazlar',
  summary: 'Cihaz listesi (sayfalı, filtreli)',
  query: assetListQuery,
});
assetsRouter.get('/', authorize('assets:read'), async (req, res) => {
  res.json(await service.listAssets(assetListQuery.parse(req.query), ctxOf(req)));
});

doc({
  method: 'get',
  path: '/assets/:id',
  tag: 'Cihazlar',
  summary: 'Cihaz detayı ve zimmet geçmişi',
});
assetsRouter.get('/:id', authorize('assets:read'), async (req, res) => {
  res.json(await service.getAsset(parseId(req), ctxOf(req)));
});

doc({
  method: 'post',
  path: '/assets',
  tag: 'Cihazlar',
  summary: 'Cihaz ekle (etiket otomatik)',
  multipart: assetCreateBody.extend({ mainPhoto: photoField }),
  status: 201,
});
assetsRouter.post('/', authorize('assets:write'), uploadImages('mainPhoto'), async (req, res) => {
  const input = assetCreateBody.parse(req.body);
  res.status(201).json(await service.createAsset(input, uploadedNames(req), ctxOf(req)));
});

doc({
  method: 'put',
  path: '/assets/:id',
  tag: 'Cihazlar',
  summary: 'Cihaz güncelle (yalnızca izinli alanlar)',
  multipart: assetUpdateBody.extend({ mainPhoto: photoField }),
});
assetsRouter.put('/:id', authorize('assets:write'), uploadImages('mainPhoto'), async (req, res) => {
  const input = assetUpdateBody.parse(req.body);
  res.json(await service.updateAsset(parseId(req), input, uploadedNames(req), ctxOf(req)));
});

doc({
  method: 'delete',
  path: '/assets/:id',
  tag: 'Cihazlar',
  summary: 'Cihazı sil (soft delete, geçmiş korunur)',
});
assetsRouter.delete('/:id', authorize('assets:delete'), async (req, res) => {
  await service.deleteAsset(parseId(req), ctxOf(req));
  res.json({ message: 'Cihaz silindi. Zimmet geçmişi korunuyor.' });
});

doc({
  method: 'post',
  path: '/assets/:id/restore',
  tag: 'Cihazlar',
  summary: 'Silinmiş cihazı geri al',
});
assetsRouter.post('/:id/restore', authorize('assets:delete'), async (req, res) => {
  res.json(await service.restoreAsset(parseId(req), ctxOf(req)));
});

doc({
  method: 'get',
  path: '/assets/:id/history',
  tag: 'Cihazlar',
  summary: 'Cihazın denetim kayıtları',
});
assetsRouter.get('/:id/history', authorize('assets:write'), async (req, res) => {
  res.json(await service.assetHistory(parseId(req)));
});

doc({
  method: 'post',
  path: '/assets/:id/assign',
  tag: 'Zimmet',
  summary: 'Cihazı kullanıcıya zimmetle',
  multipart: assignBody.extend({ conditionPhoto: photoField }),
});
assetsRouter.post(
  '/:id/assign',
  authorize('assignments:write'),
  uploadImages('conditionPhoto'),
  async (req, res) => {
    const input = assignBody.parse(req.body);
    const ctx = ctxOf(req);
    const assignment = await prisma.$transaction((tx) =>
      assignAssetTx(tx, ctx, { assetId: parseId(req), ...input, photos: uploadedNames(req) })
    );
    res.json({ message: 'Cihaz zimmetlendi.', assignment });
  }
);

doc({
  method: 'post',
  path: '/assets/:id/return',
  tag: 'Zimmet',
  summary: 'Cihazı iade al',
  body: returnBody,
});
assetsRouter.post('/:id/return', authorize('assignments:write'), async (req, res) => {
  const input = returnBody.parse(req.body ?? {});
  const ctx = ctxOf(req);
  const result = await prisma.$transaction((tx) =>
    returnAssetTx(tx, ctx, { assetId: parseId(req), ...input })
  );
  res.json({ message: 'Cihaz iade alındı.', ...result });
});
