import { Button, Card, Group, Image, Table, Text, Title } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { IconPrinter, IconQrcode, IconTool } from '@tabler/icons-react';
import { useEffect, useState } from 'react';
import { api, downloadFile, errorMessage } from '../api/client';
import { useAssetMaintenance } from '../api/hooks';
import type { AssetDetail } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { MaintenanceActions, MaintenanceStatusBadge, OpenMaintenanceModal } from '../features/maintenance';
import { maintenanceTypeLabel } from '../i18n/tr';
import { fmtDate } from '../lib/format';
import { notifications } from '@mantine/notifications';

/** Cihaz detayında QR/etiket ve bakım geçmişi (Faz 5) */
export function AssetExtras({ asset }: { asset: AssetDetail }) {
  const { can } = useAuth();
  if (!can('assets:export')) return null;
  return (
    <>
      {can('assets:write') && <QrCard asset={asset} />}
      <MaintenanceCard asset={asset} />
    </>
  );
}

function QrCard({ asset }: { asset: AssetDetail }) {
  const [src, setSrc] = useState<string | null>(null);

  // QR görseli token gerektirdiği için blob olarak alınır
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    api
      .get(`/assets/${asset.id}/qr`, { responseType: 'blob' })
      .then((r) => {
        if (cancelled) return;
        url = URL.createObjectURL(r.data as Blob);
        setSrc(url);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [asset.id]);

  const printLabel = () =>
    downloadFile(`/assets/labels/pdf?ids=${asset.id}`, `${asset.assetTag}-etiket.pdf`).catch((e) =>
      notifications.show({ color: 'red', message: errorMessage(e) })
    );

  return (
    <Card withBorder radius="md" mt="md">
      <Group justify="space-between" align="flex-start">
        <div>
          <Title order={4}>
            <Group gap={6}>
              <IconQrcode size={20} /> QR etiket
            </Group>
          </Title>
          <Text size="sm" c="dimmed" mt={4} maw={420}>
            Telefon kamerasıyla okutulunca bu cihazın sayfası açılır. Etiket 3x8 A4 etiket kağıdına uygundur.
          </Text>
          <Button mt="md" variant="light" leftSection={<IconPrinter size={16} />} onClick={printLabel}>
            Etiket PDF'i indir
          </Button>
        </div>
        {src && <Image src={src} alt={`${asset.assetTag} QR kodu`} w={120} h={120} />}
      </Group>
    </Card>
  );
}

function MaintenanceCard({ asset }: { asset: AssetDetail }) {
  const { can } = useAuth();
  const { data } = useAssetMaintenance(asset.id);
  const [opened, modal] = useDisclosure();
  const hasOpen = data?.some((m) => m.status === 'OPEN');
  const canOpen =
    can('maintenance:write') &&
    !hasOpen &&
    !asset.assignedUserId &&
    !['RETIRED', 'LOST'].includes(asset.status);

  return (
    <Card withBorder radius="md" mt="md">
      <Group justify="space-between" mb="sm">
        <Title order={4}>Bakım / arıza geçmişi</Title>
        {canOpen && (
          <Button size="xs" leftSection={<IconTool size={14} />} onClick={modal.open}>
            Bakım kaydı aç
          </Button>
        )}
      </Group>
      {asset.assignedUserId && can('maintenance:write') && (
        <Text size="xs" c="dimmed" mb="sm">
          Zimmetli cihaz bakıma alınamaz; önce iade alın.
        </Text>
      )}
      {data && data.length === 0 ? (
        <Text size="sm" c="dimmed">
          Kayıt yok.
        </Text>
      ) : (
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Tarih</Table.Th>
              <Table.Th>Tür</Table.Th>
              <Table.Th>Başlık</Table.Th>
              <Table.Th>Durum</Table.Th>
              <Table.Th>Maliyet</Table.Th>
              <Table.Th />
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data?.map((m) => (
              <Table.Tr key={m.id}>
                <Table.Td>{fmtDate(m.startedAt)}</Table.Td>
                <Table.Td>{maintenanceTypeLabel[m.type]}</Table.Td>
                <Table.Td>
                  {m.title}
                  {m.resultNotes && (
                    <Text size="xs" c="dimmed">
                      {m.resultNotes}
                    </Text>
                  )}
                </Table.Td>
                <Table.Td>
                  <MaintenanceStatusBadge status={m.status} />
                </Table.Td>
                <Table.Td>{m.cost ? `${Number(m.cost).toLocaleString('tr-TR')} TL` : '-'}</Table.Td>
                <Table.Td>{can('maintenance:write') && <MaintenanceActions record={m} />}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
      <OpenMaintenanceModal assetId={asset.id} opened={opened} onClose={modal.close} />
    </Card>
  );
}
