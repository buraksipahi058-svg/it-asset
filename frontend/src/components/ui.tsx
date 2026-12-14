import {
  Badge,
  Center,
  Group,
  Image,
  Loader,
  Pagination,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import type { ReactNode } from 'react';
import type { AssetStatus } from '../api/types';
import { statusColor, statusLabel, t } from '../i18n/tr';

export function StatusBadge({ status }: { status: AssetStatus }) {
  return (
    <Badge color={statusColor[status]} variant="light">
      {statusLabel[status]}
    </Badge>
  );
}

export function PageHeader({
  title,
  actions,
  description,
}: {
  title: string;
  actions?: ReactNode;
  description?: string;
}) {
  return (
    <Group justify="space-between" align="flex-start" mb="lg" wrap="wrap">
      <Stack gap={2}>
        <Title order={2}>{title}</Title>
        {description && (
          <Text c="dimmed" size="sm">
            {description}
          </Text>
        )}
      </Stack>
      {actions && <Group>{actions}</Group>}
    </Group>
  );
}

export function PageLoader() {
  return (
    <Center h={240}>
      <Loader />
    </Center>
  );
}

export function EmptyState({ text = t.noData }: { text?: string }) {
  return (
    <Center py="xl">
      <Text c="dimmed">{text}</Text>
    </Center>
  );
}

export function Pager({
  page,
  pageSize,
  total,
  onChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onChange: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <Group justify="space-between" mt="md">
      <Text size="sm" c="dimmed">
        Toplam {total} kayıt
      </Text>
      {pages > 1 && <Pagination value={page} onChange={onChange} total={pages} size="sm" />}
    </Group>
  );
}

export function PhotoGrid({ urls }: { urls: string[] }) {
  if (!urls.length)
    return (
      <Text c="dimmed" size="sm">
        Fotoğraf yok
      </Text>
    );
  return (
    <SimpleGrid cols={{ base: 2, sm: 4 }}>
      {urls.map((u) => (
        <a key={u} href={u} target="_blank" rel="noreferrer">
          <Image src={u} radius="sm" h={110} fit="cover" alt="Cihaz fotoğrafı" />
        </a>
      ))}
    </SimpleGrid>
  );
}
