import { z } from 'zod';
import { AssetStatus } from '@prisma/client';
import { emptyToUndefined, paginationQuery } from '../../lib/http';

const str = (max: number, label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} zorunludur.`)
    .max(max, `${label} en fazla ${max} karakter olabilir.`);

const optionalDate = z.preprocess(emptyToUndefined, z.coerce.date().optional().nullable());
const optionalText = z.preprocess(
  emptyToUndefined,
  z.string().trim().max(2000).optional().nullable()
);

/** Form-data ile gelir: sayılar ve tarihler string olarak ulaşır, coerce ile çevrilir. */
export const assetCreateBody = z.object({
  name: str(150, 'Cihaz adı'),
  brand: str(100, 'Marka'),
  model: str(100, 'Model'),
  serialNumber: str(100, 'Seri numarası'),
  purchaseDate: optionalDate,
  warrantyEndDate: optionalDate,
  notes: optionalText,
  categoryId: z.coerce.number().int().positive('Kategori seçin.'),
  locationId: z.coerce.number().int().positive('Lokasyon seçin.'),
});

/** Güncellemede değiştirilebilecek alanlar — beyaz liste (mass assignment'a karşı). */
export const assetUpdateBody = assetCreateBody.partial().extend({
  // Zimmet durumu yalnızca zimmet/iade işlemleriyle değişir; burada IN_USE verilemez.
  status: z
    .enum([
      AssetStatus.IN_STORAGE,
      AssetStatus.FAULTY,
      AssetStatus.LOST,
      AssetStatus.RETIRED,
      AssetStatus.UNDER_MAINTENANCE,
    ])
    .optional(),
  /** Tutulacak mevcut fotoğraflar (dosya adları). Gönderilmezse mevcutlar korunur. */
  keepPhotos: z.preprocess(
    (v) => (typeof v === 'string' ? (v === '' ? [] : v.split(',')) : v),
    z.array(z.string()).optional()
  ),
});

export const assetListQuery = paginationQuery.extend({
  q: z.string().trim().optional(),
  name: z.string().trim().optional(),
  serialNumber: z.string().trim().optional(),
  user: z.string().trim().optional(),
  status: z.enum(AssetStatus).optional(),
  categoryId: z.coerce.number().int().positive().optional(),
  locationId: z.coerce.number().int().positive().optional(),
  assignedUserId: z.coerce.number().int().positive().optional(),
  deleted: z.enum(['true', 'false']).optional(),
  sort: z
    .enum([
      'createdAt',
      'name',
      'assetTag',
      'status',
      'purchaseDate',
      'serialNumber',
      'warrantyEndDate',
    ])
    .default('createdAt'),
  /** Garantisi bugünden itibaren N gün içinde bitecek cihazlar */
  warrantyWithinDays: z.coerce.number().int().min(0).max(3650).optional(),
});

export const assignBody = z.object({
  userId: z.coerce.number().int().positive('Kullanıcı seçin.'),
  notes: optionalText,
});

export const returnBody = z.object({
  notes: optionalText,
  status: z
    .enum([AssetStatus.IN_STORAGE, AssetStatus.FAULTY, AssetStatus.UNDER_MAINTENANCE])
    .optional(),
});
