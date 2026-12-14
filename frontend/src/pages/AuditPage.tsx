import { Card, Code, Group, Select, Table, Text } from '@mantine/core';
import { useState } from 'react';
import { useAuditLogs } from '../api/hooks';
import { EmptyState, PageHeader, Pager } from '../components/ui';
import { auditActionLabel, entityLabel, toOptions } from '../i18n/tr';
import { fmtDateTime } from '../lib/format';

const PAGE_SIZE = 30;

export function AuditPage() {
  const [page, setPage] = useState(1);
  const [action, setAction] = useState<string | null>(null);
  const [entityType, setEntityType] = useState<string | null>(null);
  const { data } = useAuditLogs({ page, pageSize: PAGE_SIZE, action, entityType });

  return (
    <>
      <PageHeader title="Denetim kayıtları" description="Sistemde kim, ne zaman, neyi değiştirdi" />
      <Card withBorder radius="md">
        <Group mb="md" grow>
          <Select
            placeholder="İşlem"
            data={toOptions(auditActionLabel)}
            value={action}
            onChange={(v) => {
              setAction(v);
              setPage(1);
            }}
            clearable
          />
          <Select
            placeholder="Kayıt türü"
            data={toOptions(entityLabel)}
            value={entityType}
            onChange={(v) => {
              setEntityType(v);
              setPage(1);
            }}
            clearable
          />
        </Group>
        <Table.ScrollContainer minWidth={800}>
          <Table striped>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Tarih</Table.Th>
                <Table.Th>Kişi</Table.Th>
                <Table.Th>İşlem</Table.Th>
                <Table.Th>Kayıt</Table.Th>
                <Table.Th>Önce → Sonra</Table.Th>
                <Table.Th>IP</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data?.data.map((l) => (
                <Table.Tr key={l.id}>
                  <Table.Td style={{ whiteSpace: 'nowrap' }}>{fmtDateTime(l.createdAt)}</Table.Td>
                  <Table.Td>{l.actor?.name ?? 'Sistem'}</Table.Td>
                  <Table.Td>{auditActionLabel[l.action]}</Table.Td>
                  <Table.Td>
                    {entityLabel[l.entityType] ?? l.entityType} #{l.entityId}
                  </Table.Td>
                  <Table.Td maw={380}>
                    {l.before != null && (
                      <Code block fz="xs" c="red">
                        {JSON.stringify(l.before)}
                      </Code>
                    )}
                    {l.after != null && (
                      <Code block fz="xs" c="green">
                        {JSON.stringify(l.after)}
                      </Code>
                    )}
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs">{l.ip ?? '-'}</Text>
                  </Table.Td>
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
