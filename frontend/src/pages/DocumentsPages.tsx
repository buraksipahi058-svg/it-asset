import {
  Anchor,
  Badge,
  Button,
  Card,
  Grid,
  Group,
  Modal,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconDownload, IconPlus, IconSearch, IconTrash, IconArrowBackUp } from '@tabler/icons-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api, downloadFile } from '../api/client';
import { useApiMutation, useAssets, useDocument, useDocuments, useUsers } from '../api/hooks';
import type { AssignmentDocument, DocumentItem, ItemType } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, PageHeader, PageLoader, Pager } from '../components/ui';
import { confirmAction } from '../components/confirm';
import { itemTypeLabel, toOptions } from '../i18n/tr';
import { fmtDate, toIsoDate } from '../lib/format';

const PAGE_SIZE = 20;

export function DocumentsListPage() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [dq] = useDebouncedValue(q, 350);
  const page = Number(params.get('page') ?? 1);
  const state = params.get('state') ?? '';
  const { data } = useDocuments({ q: dq, state, page, pageSize: PAGE_SIZE });
  const [opened, modal] = useDisclosure();

  return (
    <>
      <PageHeader
        title="Zimmet belgeleri"
        description="Kişiye teslim edilen kalemlerin tek tutanakta toplandığı belgeler"
        actions={
          can('documents:write') && (
            <Button leftSection={<IconPlus size={16} />} onClick={modal.open}>
              Yeni belge
            </Button>
          )
        }
      />
      <Card withBorder radius="md">
        <Group mb="md" grow>
          <TextInput
            leftSection={<IconSearch size={16} />}
            placeholder="Belge no, kişi, departman"
            value={q}
            onChange={(e) => setQ(e.currentTarget.value)}
          />
          <Select
            data={[
              { value: '', label: 'Tümü' },
              { value: 'open', label: 'Açık' },
              { value: 'closed', label: 'Kapalı (tümü iade)' },
            ]}
            value={state}
            allowDeselect={false}
            onChange={(v) => setParams(v ? { state: v } : {})}
          />
        </Group>
        <Table highlightOnHover striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Belge no</Table.Th>
              <Table.Th>Personel</Table.Th>
              <Table.Th>Departman</Table.Th>
              <Table.Th>Teslim</Table.Th>
              <Table.Th>Kalem</Table.Th>
              <Table.Th>Durum</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data?.data.map((d) => (
              <Table.Tr
                key={d.id}
                style={{ cursor: 'pointer' }}
                onClick={() => navigate(`/documents/${d.id}`)}
              >
                <Table.Td ff="monospace">{d.documentNo}</Table.Td>
                <Table.Td>{d.user.name}</Table.Td>
                <Table.Td>{d.department ?? '-'}</Table.Td>
                <Table.Td>{fmtDate(d.deliveryDate)}</Table.Td>
                <Table.Td>{d._count?.items ?? 0}</Table.Td>
                <Table.Td>
                  {d.returnDate ? <Badge color="gray">Kapalı</Badge> : <Badge color="green">Açık</Badge>}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        {data && data.data.length === 0 && <EmptyState />}
        {data && (
          <Pager
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            onChange={(p) => setParams({ ...(state && { state }), page: String(p) })}
          />
        )}
      </Card>
      <CreateDocumentModal opened={opened} onClose={modal.close} />
    </>
  );
}

function CreateDocumentModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const users = useUsers({ isActive: 'true', pageSize: 500 }, opened);
  const [userId, setUserId] = useState<string | null>(null);
  const [department, setDepartment] = useState('');
  const [documentNo, setDocumentNo] = useState('');
  const [deliveryDate, setDeliveryDate] = useState<Date | null>(new Date());
  const [notes, setNotes] = useState('');

  const m = useApiMutation(
    async () =>
      (
        await api.post<AssignmentDocument>('/user-assignments', {
          userId: Number(userId),
          department,
          documentNo,
          deliveryDate: toIsoDate(deliveryDate),
          notes,
        })
      ).data,
    {
      success: 'Belge oluşturuldu.',
      invalidate: [['documents']],
      onSuccess: (d) => navigate(`/documents/${d.id}`),
    }
  );

  return (
    <Modal opened={opened} onClose={onClose} title="Yeni zimmet belgesi">
      <Stack>
        <Select
          label="Personel"
          withAsterisk
          searchable
          data={(users.data?.data ?? []).map((u) => ({
            value: String(u.id),
            label: `${u.name} (${u.email})`,
          }))}
          value={userId}
          onChange={(v) => {
            setUserId(v);
            const u = users.data?.data.find((x) => String(x.id) === v);
            if (u?.department && !department) setDepartment(u.department);
          }}
        />
        <TextInput
          label="Departman"
          value={department}
          onChange={(e) => setDepartment(e.currentTarget.value)}
        />
        <TextInput
          label="Belge no"
          description="Boş bırakırsanız otomatik verilir (ZIM-YYYY-NNNN)"
          value={documentNo}
          onChange={(e) => setDocumentNo(e.currentTarget.value)}
        />
        <DateInput
          label="Teslim tarihi"
          valueFormat="DD.MM.YYYY"
          value={deliveryDate}
          onChange={(v) => setDeliveryDate(v ? new Date(v) : null)}
        />
        <Textarea label="Not" value={notes} onChange={(e) => setNotes(e.currentTarget.value)} />
        <Group justify="flex-end">
          <Button disabled={!userId} loading={m.isPending} onClick={() => m.mutate(undefined)}>
            Oluştur
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

export function DocumentDetailPage() {
  const id = Number(useParams().id);
  const navigate = useNavigate();
  const { can } = useAuth();
  const { data: d, isLoading } = useDocument(id);
  const [opened, modal] = useDisclosure();
  const inv = [['document'], ['documents'], ['asset'], ['assets'], ['dashboard']];

  const returnItem = useApiMutation(
    (itemId: number) => api.post(`/user-assignments/items/${itemId}/return`),
    {
      success: 'Kalem iade alındı.',
      invalidate: inv,
    }
  );
  const deleteItem = useApiMutation((itemId: number) => api.delete(`/user-assignments/items/${itemId}`), {
    success: 'Kalem silindi.',
    invalidate: inv,
  });
  const deleteDoc = useApiMutation(() => api.delete(`/user-assignments/${id}`), {
    success: 'Belge silindi.',
    invalidate: [['documents']],
    onSuccess: () => navigate('/documents'),
  });

  if (isLoading) return <PageLoader />;
  if (!d) return <EmptyState text="Belge bulunamadı." />;
  const write = can('documents:write');
  const openItems = d.items?.filter((i) => !i.returnedAt).length ?? 0;

  return (
    <>
      <PageHeader
        title={`Zimmet belgesi ${d.documentNo}`}
        description={`${d.user.name} · ${d.department ?? '-'} · Teslim: ${fmtDate(d.deliveryDate)}`}
        actions={
          <>
            <Button
              variant="light"
              leftSection={<IconDownload size={16} />}
              onClick={() => downloadFile(`/user-assignments/${id}/pdf`, `${d.documentNo}.pdf`)}
            >
              Tutanak PDF
            </Button>
            {write && !d.returnDate && (
              <Button leftSection={<IconPlus size={16} />} onClick={modal.open}>
                Kalem ekle
              </Button>
            )}
            {write && (
              <Button
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={16} />}
                disabled={openItems > 0}
                title={openItems > 0 ? 'Önce tüm kalemleri iade alın' : undefined}
                onClick={() =>
                  confirmAction({
                    message: 'Belge silinecek.',
                    danger: true,
                    confirm: 'Sil',
                    onConfirm: () => deleteDoc.mutate(undefined),
                  })
                }
              >
                Belgeyi sil
              </Button>
            )}
          </>
        }
      />
      {d.returnDate && (
        <Badge color="gray" mb="md" size="lg">
          Tüm kalemler {fmtDate(d.returnDate)} tarihinde iade edildi
        </Badge>
      )}
      <Card withBorder radius="md">
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Cins</Table.Th>
              <Table.Th>Envanter</Table.Th>
              <Table.Th>Marka / Model</Table.Th>
              <Table.Th>Seri / IMEI</Table.Th>
              <Table.Th>Açıklama</Table.Th>
              <Table.Th>Durum</Table.Th>
              {write && <Table.Th />}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {d.items?.map((it) => (
              <Table.Tr key={it.id}>
                <Table.Td>{itemTypeLabel[it.itemType]}</Table.Td>
                <Table.Td>
                  {it.asset ? (
                    <Anchor component={Link} to={`/assets/${it.asset.id}`} ff="monospace">
                      {it.asset.assetTag}
                    </Anchor>
                  ) : (
                    '-'
                  )}
                </Table.Td>
                <Table.Td>{it.brandModel ?? '-'}</Table.Td>
                <Table.Td>{it.serialNumber ?? it.imei ?? '-'}</Table.Td>
                <Table.Td>
                  {it.description}
                  {it.phoneNumber && <Text size="xs">Tel: {it.phoneNumber}</Text>}
                </Table.Td>
                <Table.Td>
                  {it.returnedAt ? (
                    <Badge color="gray">İade {fmtDate(it.returnedAt)}</Badge>
                  ) : (
                    <Badge color="green">Zimmetli</Badge>
                  )}
                </Table.Td>
                {write && (
                  <Table.Td>
                    {!it.returnedAt && (
                      <ItemActions item={it} onReturn={returnItem.mutate} onDelete={deleteItem.mutate} />
                    )}
                  </Table.Td>
                )}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        {!d.items?.length && <EmptyState text="Belgede henüz kalem yok." />}
        {d.notes && (
          <Text size="sm" mt="md">
            Not: {d.notes}
          </Text>
        )}
      </Card>
      <AddItemModal documentId={id} opened={opened} onClose={modal.close} />
    </>
  );
}

function ItemActions({
  item,
  onReturn,
  onDelete,
}: {
  item: DocumentItem;
  onReturn: (id: number) => void;
  onDelete: (id: number) => void;
}) {
  return (
    <Group gap={4} wrap="nowrap">
      <Button
        size="xs"
        variant="light"
        color="orange"
        leftSection={<IconArrowBackUp size={14} />}
        onClick={() =>
          confirmAction({
            message: 'Kalem iade alınacak.',
            confirm: 'İade al',
            onConfirm: () => onReturn(item.id),
          })
        }
      >
        İade
      </Button>
      {!item.assetId && (
        <Button
          size="xs"
          variant="subtle"
          color="red"
          onClick={() =>
            confirmAction({
              message: 'Hatalı eklenen kalem silinecek.',
              danger: true,
              confirm: 'Sil',
              onConfirm: () => onDelete(item.id),
            })
          }
        >
          Sil
        </Button>
      )}
    </Group>
  );
}

function AddItemModal({
  documentId,
  opened,
  onClose,
}: {
  documentId: number;
  opened: boolean;
  onClose: () => void;
}) {
  const [itemType, setItemType] = useState<ItemType>('NOTEBOOK');
  const [assetId, setAssetId] = useState<string | null>(null);
  const [assetSearch, setAssetSearch] = useState('');
  const [dq] = useDebouncedValue(assetSearch, 300);
  const [fields, setFields] = useState({
    brandModel: '',
    serialNumber: '',
    imei: '',
    phoneNumber: '',
    description: '',
    warrantyStatus: '',
  });
  const storage = useAssets({ status: 'IN_STORAGE', q: dq, pageSize: 50 });

  const reset = () => {
    setAssetId(null);
    setFields({
      brandModel: '',
      serialNumber: '',
      imei: '',
      phoneNumber: '',
      description: '',
      warrantyStatus: '',
    });
  };
  const m = useApiMutation(
    () =>
      api.post(`/user-assignments/${documentId}/items`, {
        itemType,
        assetId: assetId ? Number(assetId) : undefined,
        ...fields,
      }),
    {
      success: 'Kalem eklendi.',
      invalidate: [['document'], ['assets'], ['asset'], ['dashboard']],
      onSuccess: () => {
        reset();
        onClose();
      },
    }
  );
  const set = (k: keyof typeof fields) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setFields({ ...fields, [k]: e.currentTarget.value });

  return (
    <Modal opened={opened} onClose={onClose} title="Belgeye kalem ekle" size="lg">
      <Stack>
        <Select
          label="Cins"
          data={toOptions(itemTypeLabel)}
          value={itemType}
          onChange={(v) => setItemType((v as ItemType) ?? 'OTHER')}
          allowDeselect={false}
        />
        <Select
          label="Envanterden cihaz (opsiyonel)"
          description="Seçilirse cihaz bu kişiye gerçekten zimmetlenir ve envanterde 'Kullanımda' görünür."
          searchable
          clearable
          searchValue={assetSearch}
          onSearchChange={setAssetSearch}
          data={(storage.data?.data ?? []).map((a) => ({
            value: String(a.id),
            label: `${a.assetTag} · ${a.name} · ${a.serialNumber}`,
          }))}
          value={assetId}
          onChange={setAssetId}
          nothingFoundMessage="Depoda uygun cihaz yok"
        />
        {!assetId && (
          <Grid>
            <Grid.Col span={6}>
              <TextInput label="Marka / Model" value={fields.brandModel} onChange={set('brandModel')} />
            </Grid.Col>
            <Grid.Col span={6}>
              <TextInput label="Seri no" value={fields.serialNumber} onChange={set('serialNumber')} />
            </Grid.Col>
            {(itemType === 'PHONE' || itemType === 'SIM_CARD') && (
              <>
                <Grid.Col span={6}>
                  <TextInput label="IMEI" value={fields.imei} onChange={set('imei')} />
                </Grid.Col>
                <Grid.Col span={6}>
                  <TextInput label="Telefon no" value={fields.phoneNumber} onChange={set('phoneNumber')} />
                </Grid.Col>
              </>
            )}
            <Grid.Col span={6}>
              <TextInput
                label="Garanti durumu"
                value={fields.warrantyStatus}
                onChange={set('warrantyStatus')}
              />
            </Grid.Col>
          </Grid>
        )}
        <Textarea label="Açıklama" value={fields.description} onChange={set('description')} />
        <Group justify="flex-end">
          <Button loading={m.isPending} onClick={() => m.mutate(undefined)}>
            Ekle
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
