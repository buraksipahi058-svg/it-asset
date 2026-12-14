import { Button, Card, Group, Select, Table, Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconDownload, IconPlus, IconPrinter, IconSearch } from '@tabler/icons-react';
import { notifications } from '@mantine/notifications';
import { downloadFile, errorMessage } from '../api/client';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAssets, useCategories, useLocations } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, PageHeader, Pager, StatusBadge } from '../components/ui';
import { statusLabel, toOptions } from '../i18n/tr';

const PAGE_SIZE = 20;

export function AssetsListPage() {
  const navigate = useNavigate();
  const { can, user } = useAuth();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [debouncedQ] = useDebouncedValue(q, 350);

  const filters = {
    q: params.get('q') ?? '',
    status: params.get('status') ?? '',
    categoryId: params.get('categoryId') ?? '',
    locationId: params.get('locationId') ?? '',
    deleted: params.get('deleted') ?? '',
    warrantyWithinDays: params.get('warrantyWithinDays') ?? '',
    page: Number(params.get('page') ?? 1),
  };

  // Filtreler URL'de tutulur: sayfa yenilense veya link paylaşılsa da korunur
  const setFilter = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next, { replace: true });
  };

  useEffect(() => {
    if (debouncedQ !== (params.get('q') ?? '')) setFilter('q', debouncedQ);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQ]);

  const { data, isFetching } = useAssets({
    ...filters,
    pageSize: PAGE_SIZE,
    sort: 'createdAt',
    order: 'desc',
  });
  const categories = useCategories();
  const notifyError = (e: unknown) => notifications.show({ color: 'red', message: errorMessage(e) });
  // Liste filtreleriyle aynı sonuç Excel'e aktarılır
  const exportFiltered = () => {
    const qs = new URLSearchParams(
      Object.entries(filters)
        .filter(([k, v]) => k !== 'page' && v !== '')
        .map(([k, v]) => [k, String(v)])
    );
    downloadFile(`/assets/export?${qs}`, 'cihazlar.xlsx').catch(notifyError);
  };
  // Bu sayfadaki cihazların etiketleri
  const printLabels = () =>
    downloadFile(`/assets/labels/pdf?ids=${data?.data.map((a) => a.id).join(',')}`, 'etiketler.pdf').catch(
      notifyError
    );
  const locations = useLocations();

  return (
    <>
      <PageHeader
        title="Cihazlar"
        description="Tüm demirbaşlar"
        actions={
          <Group gap="xs">
            <Button variant="default" leftSection={<IconDownload size={16} />} onClick={exportFiltered}>
              Excel
            </Button>
            {can('assets:write') && (
              <Button
                variant="default"
                leftSection={<IconPrinter size={16} />}
                disabled={!data?.data.length}
                onClick={printLabels}
              >
                Etiket bas
              </Button>
            )}
            {can('assets:write') && (
              <Button leftSection={<IconPlus size={16} />} component={Link} to="/assets/new">
                Yeni cihaz
              </Button>
            )}
          </Group>
        }
      />
      <Card withBorder radius="md">
        <Group mb="md" grow wrap="wrap">
          <TextInput
            placeholder="Etiket, ad, seri no, marka, model..."
            leftSection={<IconSearch size={16} />}
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
          />
          <Select
            placeholder="Durum"
            data={toOptions(statusLabel)}
            value={filters.status || null}
            onChange={(v) => setFilter('status', v)}
            clearable
          />
          <Select
            placeholder="Kategori"
            data={(categories.data ?? []).map((c) => ({ value: String(c.id), label: c.name }))}
            value={filters.categoryId || null}
            onChange={(v) => setFilter('categoryId', v)}
            clearable
            searchable
          />
          <Select
            placeholder="Lokasyon"
            data={(locations.data ?? []).map((l) => ({ value: String(l.id), label: l.name }))}
            value={filters.locationId || null}
            onChange={(v) => setFilter('locationId', v)}
            clearable
            searchable
          />
          <Select
            placeholder="Garanti"
            data={[
              { value: '30', label: 'Garantisi 30 günde bitecek' },
              { value: '90', label: 'Garantisi 90 günde bitecek' },
            ]}
            value={filters.warrantyWithinDays || null}
            onChange={(v) => setFilter('warrantyWithinDays', v)}
            clearable
          />
          {user?.role === 'ADMIN' && (
            <Select
              data={[
                { value: '', label: 'Aktif kayıtlar' },
                { value: 'true', label: 'Silinmiş kayıtlar' },
              ]}
              value={filters.deleted}
              onChange={(v) => setFilter('deleted', v)}
              allowDeselect={false}
            />
          )}
        </Group>

        <Table.ScrollContainer minWidth={800}>
          <Table highlightOnHover striped style={{ opacity: isFetching ? 0.6 : 1 }}>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Etiket</Table.Th>
                <Table.Th>Cihaz</Table.Th>
                <Table.Th>Seri No</Table.Th>
                <Table.Th>Kategori</Table.Th>
                <Table.Th>Lokasyon</Table.Th>
                <Table.Th>Zimmetli</Table.Th>
                <Table.Th>Durum</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data?.data.map((a) => (
                <Table.Tr
                  key={a.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => !a.deletedAt && navigate(`/assets/${a.id}`)}
                >
                  <Table.Td>
                    <Text ff="monospace" size="sm">
                      {a.assetTag}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {a.name}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {a.brand} {a.model}
                    </Text>
                  </Table.Td>
                  <Table.Td>{a.serialNumber}</Table.Td>
                  <Table.Td>{a.category.name}</Table.Td>
                  <Table.Td>{a.location.name}</Table.Td>
                  <Table.Td>{a.assignedUser?.name ?? '-'}</Table.Td>
                  <Table.Td>
                    <StatusBadge status={a.status} />
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {data && data.data.length === 0 && <EmptyState />}
        {data && (
          <Pager
            page={filters.page}
            pageSize={PAGE_SIZE}
            total={data.total}
            onChange={(p) => setFilter('page', String(p))}
          />
        )}
      </Card>
    </>
  );
}
