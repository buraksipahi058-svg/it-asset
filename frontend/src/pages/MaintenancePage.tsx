import { Anchor, Card, Group, Select, Table, Text } from '@mantine/core';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMaintenance } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, PageHeader, Pager } from '../components/ui';
import { MaintenanceActions, MaintenanceStatusBadge } from '../features/maintenance';
import { maintenanceStatusLabel, maintenanceTypeLabel, toOptions } from '../i18n/tr';
import { fmtDate } from '../lib/format';

const PAGE_SIZE = 20;

export function MaintenancePage() {
  const { can } = useAuth();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<string | null>('OPEN');
  const [type, setType] = useState<string | null>(null);
  const { data } = useMaintenance({ page, pageSize: PAGE_SIZE, status, type, order: 'desc' });

  return (
    <>
      <PageHeader title="Bakım / arıza" description="Yeni kayıt, cihazın detay sayfasından açılır" />
      <Card withBorder radius="md">
        <Group mb="md" grow>
          <Select
            placeholder="Durum"
            data={toOptions(maintenanceStatusLabel)}
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            clearable
          />
          <Select
            placeholder="Tür"
            data={toOptions(maintenanceTypeLabel)}
            value={type}
            onChange={(v) => {
              setType(v);
              setPage(1);
            }}
            clearable
          />
        </Group>
        <Table.ScrollContainer minWidth={800}>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Başlangıç</Table.Th>
                <Table.Th>Cihaz</Table.Th>
                <Table.Th>Tür</Table.Th>
                <Table.Th>Başlık</Table.Th>
                <Table.Th>Servis</Table.Th>
                <Table.Th>Durum</Table.Th>
                <Table.Th>Maliyet</Table.Th>
                <Table.Th />
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data?.data.map((m) => (
                <Table.Tr key={m.id}>
                  <Table.Td>{fmtDate(m.startedAt)}</Table.Td>
                  <Table.Td>
                    <Anchor component={Link} to={`/assets/${m.asset.id}`}>
                      {m.asset.assetTag}
                    </Anchor>
                    <Text size="xs" c="dimmed">
                      {m.asset.name}
                    </Text>
                  </Table.Td>
                  <Table.Td>{maintenanceTypeLabel[m.type]}</Table.Td>
                  <Table.Td>{m.title}</Table.Td>
                  <Table.Td>{m.vendor ?? '-'}</Table.Td>
                  <Table.Td>
                    <MaintenanceStatusBadge status={m.status} />
                  </Table.Td>
                  <Table.Td>{m.cost ? `${Number(m.cost).toLocaleString('tr-TR')} TL` : '-'}</Table.Td>
                  <Table.Td>{can('maintenance:write') && <MaintenanceActions record={m} />}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
        {data && data.data.length === 0 && <EmptyState />}
        {data && <Pager page={page} pageSize={PAGE_SIZE} total={data.total} onChange={setPage} />}
      </Card>
    </>
  );
}
