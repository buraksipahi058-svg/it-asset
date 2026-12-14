import {
  Anchor,
  Badge,
  Button,
  Card,
  FileInput,
  Grid,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Tabs,
  Text,
  Textarea,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconArrowBackUp, IconDownload, IconEdit, IconTrash, IconUserPlus } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, downloadFile, toFormData } from '../api/client';
import { useApiMutation, useAsset, useAssetHistory, useUsers } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, PageHeader, PageLoader, PhotoGrid, StatusBadge } from '../components/ui';
import { confirmAction } from '../components/confirm';
import { auditActionLabel, statusLabel } from '../i18n/tr';
import { fmtDate, fmtDateTime } from '../lib/format';
import { AssetExtras } from './AssetExtras';

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Group justify="space-between" py={6} style={{ borderBottom: '1px solid var(--mantine-color-gray-2)' }}>
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text component="div" size="sm" fw={500} ta="right">
        {children}
      </Text>
    </Group>
  );
}

export function AssetDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { can } = useAuth();
  const { data: asset, isLoading } = useAsset(id);
  const history = useAssetHistory(id, can('assets:write'));
  const [assignOpen, assign] = useDisclosure();
  const [returnOpen, ret] = useDisclosure();

  const del = useApiMutation(() => api.delete(`/assets/${id}`), {
    success: 'Cihaz silindi. Geçmişi korunuyor.',
    invalidate: [['assets'], ['dashboard']],
    onSuccess: () => navigate('/assets'),
  });

  if (isLoading) return <PageLoader />;
  if (!asset) return <EmptyState text="Cihaz bulunamadı." />;

  const canAssign = can('assignments:write');
  return (
    <>
      <PageHeader
        title={`${asset.assetTag} · ${asset.name}`}
        description={`${asset.brand} ${asset.model}`}
        actions={
          <>
            {canAssign && !asset.assignedUserId && asset.status === 'IN_STORAGE' && (
              <Button leftSection={<IconUserPlus size={16} />} onClick={assign.open}>
                Zimmetle
              </Button>
            )}
            {canAssign && asset.assignedUserId && (
              <Button color="orange" leftSection={<IconArrowBackUp size={16} />} onClick={ret.open}>
                İade al
              </Button>
            )}
            {can('assets:write') && (
              <Button
                variant="default"
                leftSection={<IconEdit size={16} />}
                component={Link}
                to={`/assets/${id}/edit`}
              >
                Düzenle
              </Button>
            )}
            {can('assets:delete') && (
              <Button
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={16} />}
                disabled={!!asset.assignedUserId}
                title={asset.assignedUserId ? 'Zimmetli cihaz silinemez' : undefined}
                onClick={() =>
                  confirmAction({
                    message: `${asset.assetTag} silinecek. Zimmet geçmişi korunur; yönetici geri alabilir.`,
                    confirm: 'Sil',
                    danger: true,
                    onConfirm: () => del.mutate(undefined),
                  })
                }
              >
                Sil
              </Button>
            )}
          </>
        }
      />

      <Grid>
        <Grid.Col span={{ base: 12, md: 5 }}>
          <Card withBorder radius="md">
            <Info label="Durum">
              <StatusBadge status={asset.status} />
            </Info>
            <Info label="Zimmetli kişi">{asset.assignedUser?.name ?? '-'}</Info>
            <Info label="Seri no">{asset.serialNumber}</Info>
            <Info label="Kategori">{asset.category.name}</Info>
            <Info label="Lokasyon">{asset.location.name}</Info>
            <Info label="Satın alma">{fmtDate(asset.purchaseDate)}</Info>
            {asset.warrantyEndDate !== undefined && (
              <Info label="Garanti bitişi">{fmtDate(asset.warrantyEndDate)}</Info>
            )}
            <Info label="Kayıt tarihi">{fmtDate(asset.createdAt)}</Info>
            {asset.notes && (
              <Text size="sm" mt="sm">
                {asset.notes}
              </Text>
            )}
          </Card>
          <Card withBorder radius="md" mt="md">
            <Title order={5} mb="sm">
              Fotoğraflar
            </Title>
            <PhotoGrid urls={asset.mainPhoto} />
          </Card>
          <AssetExtras asset={asset} />
        </Grid.Col>

        <Grid.Col span={{ base: 12, md: 7 }}>
          <Card withBorder radius="md">
            <Tabs defaultValue="assignments">
              <Tabs.List>
                <Tabs.Tab value="assignments">Zimmet geçmişi</Tabs.Tab>
                {can('assets:write') && <Tabs.Tab value="history">Değişiklik kayıtları</Tabs.Tab>}
              </Tabs.List>

              <Tabs.Panel value="assignments" pt="sm">
                {asset.assignments.length === 0 && <EmptyState text="Henüz zimmet kaydı yok." />}
                <Stack>
                  {asset.assignments.map((z) => (
                    <Card key={z.id} withBorder padding="sm">
                      <Group justify="space-between">
                        <div>
                          <Text fw={600}>{z.user.name}</Text>
                          <Text size="xs" c="dimmed">
                            {fmtDateTime(z.assignedAt)} · Teslim eden: {z.assignedBy?.name ?? '-'}
                          </Text>
                          {z.returnedAt ? (
                            <Text size="xs" c="dimmed">
                              İade: {fmtDateTime(z.returnedAt)} · Alan: {z.returnedBy?.name ?? '-'}
                              {z.returnNotes && ` · ${z.returnNotes}`}
                            </Text>
                          ) : (
                            <Badge color="green" variant="light" mt={4}>
                              Zimmette
                            </Badge>
                          )}
                          {z.acceptedAt && (
                            <Badge color="teal" variant="outline" mt={4} ml={4}>
                              Kabul edildi {fmtDate(z.acceptedAt)}
                            </Badge>
                          )}
                          {z.documentItem && (
                            <Text size="xs" mt={4}>
                              Belge:{' '}
                              <Anchor
                                component={Link}
                                to={`/documents/${z.documentItem.assignmentDocumentId}`}
                                size="xs"
                              >
                                {z.documentItem.document.documentNo}
                              </Anchor>
                            </Text>
                          )}
                          {z.notes && <Text size="xs">{z.notes}</Text>}
                        </div>
                        <Button
                          size="xs"
                          variant="light"
                          leftSection={<IconDownload size={14} />}
                          onClick={() => downloadFile(`/assignments/${z.id}/pdf`, `zimmet-${z.id}.pdf`)}
                        >
                          Tutanak PDF
                        </Button>
                      </Group>
                      {z.conditionPhoto.length > 0 && (
                        <Stack mt="xs" gap={4}>
                          <Text size="xs" c="dimmed">
                            Teslim anı fotoğrafları
                          </Text>
                          <PhotoGrid urls={z.conditionPhoto} />
                        </Stack>
                      )}
                    </Card>
                  ))}
                </Stack>
              </Tabs.Panel>

              <Tabs.Panel value="history" pt="sm">
                <Table striped>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Tarih</Table.Th>
                      <Table.Th>Kişi</Table.Th>
                      <Table.Th>İşlem</Table.Th>
                      <Table.Th>Değişiklik</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {history.data?.map((h) => (
                      <Table.Tr key={h.id}>
                        <Table.Td>{fmtDateTime(h.createdAt)}</Table.Td>
                        <Table.Td>{h.actor?.name ?? 'Sistem'}</Table.Td>
                        <Table.Td>{auditActionLabel[h.action]}</Table.Td>
                        <Table.Td>
                          <Text size="xs" ff="monospace" style={{ wordBreak: 'break-word' }}>
                            {h.after ? JSON.stringify(h.after) : ''}
                          </Text>
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Tabs.Panel>
            </Tabs>
          </Card>
        </Grid.Col>
      </Grid>

      <AssignModal assetId={id} opened={assignOpen} onClose={assign.close} />
      <ReturnModal assetId={id} opened={returnOpen} onClose={ret.close} />
    </>
  );
}

function AssignModal({
  assetId,
  opened,
  onClose,
}: {
  assetId: number;
  opened: boolean;
  onClose: () => void;
}) {
  const users = useUsers({ isActive: 'true', pageSize: 500 }, opened);
  const [userId, setUserId] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);

  const m = useApiMutation(
    () => api.post(`/assets/${assetId}/assign`, toFormData({ userId, notes }, { conditionPhoto: photos })),
    {
      success: 'Cihaz zimmetlendi.',
      invalidate: [['asset'], ['assets'], ['dashboard']],
      onSuccess: () => {
        onClose();
        setUserId(null);
        setNotes('');
        setPhotos([]);
      },
    }
  );

  return (
    <Modal opened={opened} onClose={onClose} title="Cihazı zimmetle">
      <Stack>
        <Select
          label="Kullanıcı"
          withAsterisk
          searchable
          data={(users.data?.data ?? []).map((u) => ({
            value: String(u.id),
            label: `${u.name} (${u.email})`,
          }))}
          value={userId}
          onChange={setUserId}
        />
        <Textarea label="Not" value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
        <FileInput
          label="Teslim anı fotoğrafları"
          accept="image/jpeg,image/png,image/webp"
          multiple
          clearable
          value={photos}
          onChange={(f) => setPhotos(f.slice(0, 5))}
        />
        <Group justify="flex-end">
          <Button disabled={!userId} loading={m.isPending} onClick={() => m.mutate(undefined)}>
            Zimmetle
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function ReturnModal({
  assetId,
  opened,
  onClose,
}: {
  assetId: number;
  opened: boolean;
  onClose: () => void;
}) {
  const [status, setStatus] = useState<string>('IN_STORAGE');
  const [notes, setNotes] = useState('');
  const m = useApiMutation(() => api.post(`/assets/${assetId}/return`, { status, notes }), {
    success: 'Cihaz iade alındı.',
    invalidate: [['asset'], ['assets'], ['dashboard'], ['document'], ['documents']],
    onSuccess: () => {
      onClose();
      setNotes('');
    },
  });
  return (
    <Modal opened={opened} onClose={onClose} title="Cihazı iade al">
      <Stack>
        <Select
          label="İade sonrası durum"
          data={(['IN_STORAGE', 'FAULTY', 'UNDER_MAINTENANCE'] as const).map((s) => ({
            value: s,
            label: statusLabel[s],
          }))}
          value={status}
          onChange={(v) => setStatus(v ?? 'IN_STORAGE')}
          allowDeselect={false}
        />
        <Textarea
          label="İade notu"
          placeholder="Örn. ekranda çizik var"
          value={notes}
          onChange={(e) => setNotes(e.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button color="orange" loading={m.isPending} onClick={() => m.mutate(undefined)}>
            İade al
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
