import {
  Button,
  Card,
  FileInput,
  Grid,
  Group,
  Image,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  CloseButton,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { api, toFormData } from '../api/client';
import { useApiMutation, useAsset, useCategories, useLocations } from '../api/hooks';
import type { Asset } from '../api/types';
import { PageHeader, PageLoader } from '../components/ui';
import { statusLabel, t } from '../i18n/tr';
import { toIsoDate } from '../lib/format';

const schema = z.object({
  name: z.string().trim().min(1, 'Cihaz adı zorunludur.'),
  brand: z.string().trim().min(1, 'Marka zorunludur.'),
  model: z.string().trim().min(1, 'Model zorunludur.'),
  serialNumber: z.string().trim().min(1, 'Seri numarası zorunludur.'),
  categoryId: z.string().min(1, 'Kategori seçin.'),
  locationId: z.string().min(1, 'Lokasyon seçin.'),
  purchaseDate: z.date().nullable().optional(),
  warrantyEndDate: z.date().nullable().optional(),
  status: z.string().optional(),
  notes: z.string().optional(),
});
type Form = z.infer<typeof schema>;

const editableStatuses = ['IN_STORAGE', 'FAULTY', 'UNDER_MAINTENANCE', 'LOST', 'RETIRED'] as const;
const MAX_PHOTOS = 5;

export function AssetFormPage() {
  const { id } = useParams();
  const editId = id ? Number(id) : undefined;
  const navigate = useNavigate();
  const existing = useAsset(editId);
  const categories = useCategories();
  const locations = useLocations();
  const [files, setFiles] = useState<File[]>([]);
  const [keepOverride, setKeep] = useState<string[] | null>(null);
  const keep = keepOverride ?? existing.data?.photoNames ?? [];

  const { register, handleSubmit, control, reset, formState } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    const a = existing.data;
    if (!a) return;
    reset({
      name: a.name,
      brand: a.brand,
      model: a.model,
      serialNumber: a.serialNumber,
      categoryId: String(a.categoryId),
      locationId: String(a.locationId),
      purchaseDate: a.purchaseDate ? new Date(a.purchaseDate) : null,
      warrantyEndDate: a.warrantyEndDate ? new Date(a.warrantyEndDate) : null,
      status: a.status,
      notes: a.notes ?? '',
    });
  }, [existing.data, reset]);

  const save = useApiMutation(
    async (v: Form) => {
      const values: Record<string, unknown> = {
        ...v,
        purchaseDate: toIsoDate(v.purchaseDate),
        warrantyEndDate: toIsoDate(v.warrantyEndDate),
        notes: v.notes ?? '',
      };
      if (editId) {
        // Zimmetli cihazın durumu formdan değiştirilemez
        if (existing.data?.assignedUserId || v.status === existing.data?.status) delete values.status;
        values.keepPhotos = keep;
        return (await api.put<Asset>(`/assets/${editId}`, toFormData(values, { mainPhoto: files }))).data;
      }
      delete values.status;
      return (await api.post<Asset>('/assets', toFormData(values, { mainPhoto: files }))).data;
    },
    {
      success: editId ? 'Cihaz güncellendi.' : 'Cihaz eklendi.',
      invalidate: [['assets'], ['asset'], ['dashboard']],
      onSuccess: (a) => navigate(`/assets/${a.id}`),
    }
  );

  if (editId && existing.isLoading) return <PageLoader />;
  const a = existing.data;
  const photoSlots = MAX_PHOTOS - keep.length;

  return (
    <>
      <PageHeader title={editId ? `Cihazı düzenle — ${a?.assetTag ?? ''}` : 'Yeni cihaz'} />
      <Card withBorder radius="md" maw={900}>
        <form onSubmit={handleSubmit((v) => save.mutate(v))}>
          <Grid>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput
                label="Cihaz adı"
                withAsterisk
                {...register('name')}
                error={formState.errors.name?.message}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput
                label="Seri numarası"
                withAsterisk
                {...register('serialNumber')}
                error={formState.errors.serialNumber?.message}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput
                label="Marka"
                withAsterisk
                {...register('brand')}
                error={formState.errors.brand?.message}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <TextInput
                label="Model"
                withAsterisk
                {...register('model')}
                error={formState.errors.model?.message}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <Controller
                control={control}
                name="categoryId"
                render={({ field, fieldState }) => (
                  <Select
                    label="Kategori"
                    withAsterisk
                    searchable
                    data={(categories.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
                    value={field.value ?? null}
                    onChange={(v) => field.onChange(v ?? '')}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 6 }}>
              <Controller
                control={control}
                name="locationId"
                render={({ field, fieldState }) => (
                  <Select
                    label="Lokasyon"
                    withAsterisk
                    searchable
                    data={(locations.data ?? []).map((l) => ({ value: String(l.id), label: l.name }))}
                    value={field.value ?? null}
                    onChange={(v) => field.onChange(v ?? '')}
                    error={fieldState.error?.message}
                  />
                )}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 4 }}>
              <Controller
                control={control}
                name="purchaseDate"
                render={({ field }) => (
                  <DateInput
                    label="Satın alma tarihi"
                    valueFormat="DD.MM.YYYY"
                    clearable
                    value={field.value ?? null}
                    onChange={(v) => field.onChange(v ? new Date(v) : null)}
                  />
                )}
              />
            </Grid.Col>
            <Grid.Col span={{ base: 12, sm: 4 }}>
              <Controller
                control={control}
                name="warrantyEndDate"
                render={({ field }) => (
                  <DateInput
                    label="Garanti bitiş tarihi"
                    valueFormat="DD.MM.YYYY"
                    clearable
                    value={field.value ?? null}
                    onChange={(v) => field.onChange(v ? new Date(v) : null)}
                  />
                )}
              />
            </Grid.Col>
            {editId && (
              <Grid.Col span={{ base: 12, sm: 4 }}>
                <Controller
                  control={control}
                  name="status"
                  render={({ field }) => (
                    <Select
                      label="Durum"
                      disabled={!!a?.assignedUserId}
                      description={a?.assignedUserId ? 'Zimmetli cihazın durumu iade ile değişir' : undefined}
                      data={
                        a?.assignedUserId
                          ? [{ value: 'IN_USE', label: statusLabel.IN_USE }]
                          : editableStatuses.map((s) => ({ value: s, label: statusLabel[s] }))
                      }
                      value={field.value ?? null}
                      onChange={(v) => field.onChange(v ?? undefined)}
                    />
                  )}
                />
              </Grid.Col>
            )}
            <Grid.Col span={12}>
              <Textarea label="Notlar" autosize minRows={2} {...register('notes')} />
            </Grid.Col>
            <Grid.Col span={12}>
              {a && keep.length > 0 && (
                <Stack gap={4} mb="xs">
                  <Text size="sm" fw={500}>
                    Mevcut fotoğraflar
                  </Text>
                  <Group>
                    {a.photoNames.map((name, i) =>
                      keep.includes(name) ? (
                        <div key={name} style={{ position: 'relative' }}>
                          <Image src={a.mainPhoto[i]} w={90} h={70} radius="sm" fit="cover" />
                          <CloseButton
                            size="sm"
                            style={{ position: 'absolute', top: 2, right: 2, background: 'white' }}
                            aria-label="Fotoğrafı kaldır"
                            onClick={() => setKeep(keep.filter((k) => k !== name))}
                          />
                        </div>
                      ) : null
                    )}
                  </Group>
                </Stack>
              )}
              <FileInput
                label="Fotoğraf ekle"
                description={`JPG, PNG veya WEBP. En fazla ${photoSlots} dosya daha.`}
                accept="image/jpeg,image/png,image/webp"
                multiple
                clearable
                value={files}
                onChange={(f) => setFiles(f.slice(0, photoSlots))}
                disabled={photoSlots <= 0}
              />
            </Grid.Col>
          </Grid>
          <Group justify="flex-end" mt="lg">
            <Button variant="default" onClick={() => navigate(-1)}>
              {t.cancel}
            </Button>
            <Button type="submit" loading={save.isPending}>
              {t.save}
            </Button>
          </Group>
        </form>
      </Card>
    </>
  );
}
