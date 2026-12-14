import { Card, Group, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { Link } from 'react-router-dom';
import { useDashboard } from '../api/hooks';
import type { AssetStatus } from '../api/types';
import { PageHeader, PageLoader, StatusBadge } from '../components/ui';
import { auditActionLabel, entityLabel, statusColor, statusLabel } from '../i18n/tr';
import { fmtDate, fmtDateTime } from '../lib/format';

function Stat({ label, value, color, to }: { label: string; value: number; color?: string; to?: string }) {
  const body = (
    <Card withBorder padding="md" radius="md">
      <Text size="sm" c="dimmed">
        {label}
      </Text>
      <Text fw={700} fz={28} c={color}>
        {value}
      </Text>
    </Card>
  );
  return to ? (
    <Link to={to} style={{ textDecoration: 'none' }}>
      {body}
    </Link>
  ) : (
    body
  );
}

export function DashboardPage() {
  const { data, isLoading } = useDashboard();
  if (isLoading || !data) return <PageLoader />;

  const statuses = Object.keys(statusLabel) as AssetStatus[];
  return (
    <>
      <PageHeader title="Dashboard" description="Envanterin genel durumu" />
      <SimpleGrid cols={{ base: 2, sm: 4 }} mb="lg">
        <Stat label="Toplam cihaz" value={data.totalAssets} to="/assets" />
        <Stat label="Açık zimmet belgesi" value={data.openDocuments} to="/documents?state=open" />
        {data.openMaintenance !== undefined && (
          <Stat label="Açık bakım kaydı" value={data.openMaintenance} color="yellow" to="/maintenance" />
        )}
        {data.warranty && <Stat label="Garantisi bitmiş" value={data.warranty.expired} color="red" />}
      </SimpleGrid>
      <SimpleGrid cols={{ base: 2, sm: 3, md: 6 }} mb="lg">
        {statuses.map((s) => (
          <Stat
            key={s}
            label={statusLabel[s]}
            value={data.statusCounts[s]}
            color={statusColor[s]}
            to={`/assets?status=${s}`}
          />
        ))}
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Card withBorder radius="md">
          <Title order={4} mb="sm">
            Kategoriye göre
          </Title>
          <Table>
            <Table.Tbody>
              {data.byCategory.map((c) => (
                <Table.Tr key={c.categoryId}>
                  <Table.Td>
                    <Link to={`/assets?categoryId=${c.categoryId}`}>{c.name}</Link>
                  </Table.Td>
                  <Table.Td ta="right">{c.count}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>

        <Card withBorder radius="md">
          <Title order={4} mb="sm">
            Son işlemler
          </Title>
          <Stack gap={6}>
            {data.recentActivity.map((a) => (
              <Group key={a.id} justify="space-between" wrap="nowrap">
                <Text size="sm" lineClamp={1}>
                  <b>{a.actor?.name ?? 'Sistem'}</b> · {entityLabel[a.entityType] ?? a.entityType} #
                  {a.entityId} · {auditActionLabel[a.action]}
                </Text>
                <Text size="xs" c="dimmed" style={{ whiteSpace: 'nowrap' }}>
                  {fmtDateTime(a.createdAt)}
                </Text>
              </Group>
            ))}
          </Stack>
        </Card>

        {data.warranty && data.warranty.expiringSoon.length > 0 && (
          <Card withBorder radius="md">
            <Title order={4} mb="sm">
              Garantisi 60 gün içinde bitecekler
            </Title>
            <Table>
              <Table.Tbody>
                {data.warranty.expiringSoon.map((a) => (
                  <Table.Tr key={a.id}>
                    <Table.Td>
                      <Link to={`/assets/${a.id}`}>{a.assetTag}</Link> {a.name}
                    </Table.Td>
                    <Table.Td>
                      <StatusBadge status={a.status} />
                    </Table.Td>
                    <Table.Td ta="right">{fmtDate(a.warrantyEndDate)}</Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Card>
        )}
      </SimpleGrid>
    </>
  );
}
