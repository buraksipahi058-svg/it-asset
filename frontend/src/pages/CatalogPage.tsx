import { Button, Card, Group, Select, Table, Tabs, TextInput } from '@mantine/core';
import { useState } from 'react';
import { api } from '../api/client';
import { useApiMutation, useCategories, useLocations } from '../api/hooks';
import { PageHeader } from '../components/ui';
import { confirmAction } from '../components/confirm';
import { t } from '../i18n/tr';

type Row = { id: number; name: string; parentId?: number | null; _count?: { assets: number } };

function CatalogTable({
  kind,
  rows,
  parents,
}: {
  kind: 'categories' | 'locations';
  rows: Row[];
  parents?: Row[];
}) {
  const [name, setName] = useState('');
  const [parentId, setParentId] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const inv = [[kind], ['dashboard']];

  const create = useApiMutation(
    () => api.post(`/${kind}`, { name, ...(parents && { parentId: parentId ? Number(parentId) : null }) }),
    {
      success: 'Eklendi.',
      invalidate: inv,
      onSuccess: () => {
        setName('');
        setParentId(null);
      },
    }
  );
  const update = useApiMutation(
    (r: { id: number; name: string }) => api.put(`/${kind}/${r.id}`, { name: r.name }),
    {
      success: 'Güncellendi.',
      invalidate: inv,
      onSuccess: () => setEditing(null),
    }
  );
  const del = useApiMutation((id: number) => api.delete(`/${kind}/${id}`), {
    success: 'Silindi.',
    invalidate: inv,
  });
  const parentName = (id?: number | null) => parents?.find((p) => p.id === id)?.name ?? '-';

  return (
    <>
      <Group mb="md" align="flex-end">
        <TextInput
          label="Ad"
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          style={{ flex: 1 }}
        />
        {parents && (
          <Select
            label="Üst kategori"
            data={parents.map((p) => ({ value: String(p.id), label: p.name }))}
            value={parentId}
            onChange={setParentId}
            clearable
          />
        )}
        <Button
          disabled={name.trim().length < 2}
          loading={create.isPending}
          onClick={() => create.mutate(undefined)}
        >
          Ekle
        </Button>
      </Group>
      <Table striped>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>Ad</Table.Th>
            {parents && <Table.Th>Üst kategori</Table.Th>}
            <Table.Th>Cihaz sayısı</Table.Th>
            <Table.Th />
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((r) => (
            <Table.Tr key={r.id}>
              <Table.Td>
                {editing?.id === r.id ? (
                  <TextInput
                    size="xs"
                    value={editing.name}
                    onChange={(e) => setEditing({ id: r.id, name: e.currentTarget.value })}
                  />
                ) : (
                  r.name
                )}
              </Table.Td>
              {parents && <Table.Td>{parentName(r.parentId)}</Table.Td>}
              <Table.Td>{r._count?.assets ?? 0}</Table.Td>
              <Table.Td>
                <Group gap={4} justify="flex-end" wrap="nowrap">
                  {editing?.id === r.id ? (
                    <Button size="xs" onClick={() => update.mutate(editing)}>
                      {t.save}
                    </Button>
                  ) : (
                    <Button size="xs" variant="light" onClick={() => setEditing({ id: r.id, name: r.name })}>
                      {t.edit}
                    </Button>
                  )}
                  <Button
                    size="xs"
                    variant="subtle"
                    color="red"
                    disabled={(r._count?.assets ?? 0) > 0}
                    onClick={() =>
                      confirmAction({
                        message: `"${r.name}" silinecek.`,
                        danger: true,
                        confirm: 'Sil',
                        onConfirm: () => del.mutate(r.id),
                      })
                    }
                  >
                    {t.delete}
                  </Button>
                </Group>
              </Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </>
  );
}

export function CatalogPage() {
  const categories = useCategories();
  const locations = useLocations();
  return (
    <>
      <PageHeader title="Kategori ve lokasyonlar" />
      <Card withBorder radius="md">
        <Tabs defaultValue="categories">
          <Tabs.List mb="md">
            <Tabs.Tab value="categories">Kategoriler</Tabs.Tab>
            <Tabs.Tab value="locations">Lokasyonlar</Tabs.Tab>
          </Tabs.List>
          <Tabs.Panel value="categories">
            <CatalogTable kind="categories" rows={categories.data ?? []} parents={categories.data ?? []} />
          </Tabs.Panel>
          <Tabs.Panel value="locations">
            <CatalogTable kind="locations" rows={locations.data ?? []} />
          </Tabs.Panel>
        </Tabs>
      </Card>
    </>
  );
}
