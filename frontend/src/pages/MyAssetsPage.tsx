import { Badge, Button, Card, Group, Image, SimpleGrid, Stack, Text } from '@mantine/core';
import { IconCircleCheck, IconDownload } from '@tabler/icons-react';
import { api, downloadFile } from '../api/client';
import { useApiMutation, useMyAssignments } from '../api/hooks';
import { EmptyState, PageHeader, PageLoader, StatusBadge } from '../components/ui';
import { confirmAction } from '../components/confirm';
import { fmtDate } from '../lib/format';

/** Çalışan self-servis: üzerimdeki cihazlar, tutanak indirme, zimmet kabulü */
export function MyAssetsPage() {
  const { data, isLoading } = useMyAssignments();
  const accept = useApiMutation((id: number) => api.post(`/assignments/${id}/accept`), {
    success: 'Zimmeti teslim aldığınızı onayladınız.',
    invalidate: [['my-assignments']],
  });

  if (isLoading) return <PageLoader />;
  return (
    <>
      <PageHeader
        title="Zimmetimdeki cihazlar"
        description="Size teslim edilmiş ve henüz iade edilmemiş cihazlar"
      />
      {!data?.length && <EmptyState text="Üzerinizde zimmetli cihaz bulunmuyor." />}
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
        {data?.map((z) => (
          <Card key={z.id} withBorder radius="md">
            {z.asset.mainPhoto[0] && (
              <Card.Section>
                <Image src={z.asset.mainPhoto[0]} h={140} alt={z.asset.name} />
              </Card.Section>
            )}
            <Stack gap={4} mt="sm">
              <Group justify="space-between">
                <Text fw={600}>{z.asset.name}</Text>
                <StatusBadge status={z.asset.status} />
              </Group>
              <Text size="sm" c="dimmed">
                {z.asset.assetTag} · {z.asset.brand} {z.asset.model}
              </Text>
              <Text size="sm">Seri no: {z.asset.serialNumber}</Text>
              <Text size="sm">Teslim tarihi: {fmtDate(z.assignedAt)}</Text>
              {z.acceptedAt ? (
                <Badge color="teal" leftSection={<IconCircleCheck size={12} />} variant="light">
                  {fmtDate(z.acceptedAt)} tarihinde teslim aldığınızı onayladınız
                </Badge>
              ) : (
                z.acceptedAt === null && (
                  <Button
                    size="xs"
                    color="teal"
                    leftSection={<IconCircleCheck size={14} />}
                    onClick={() =>
                      confirmAction({
                        title: 'Teslim aldım',
                        message:
                          'Bu cihazı eksiksiz ve çalışır durumda teslim aldığımı, kullanım süresince şirket politikalarına uyacağımı onaylıyorum.',
                        confirm: 'Onaylıyorum',
                        onConfirm: () => accept.mutate(z.id),
                      })
                    }
                  >
                    Teslim aldığımı onayla
                  </Button>
                )
              )}
              <Button
                size="xs"
                variant="light"
                leftSection={<IconDownload size={14} />}
                onClick={() => downloadFile(`/assignments/${z.id}/pdf`, `zimmet-${z.id}.pdf`)}
              >
                Tutanağı indir
              </Button>
            </Stack>
          </Card>
        ))}
      </SimpleGrid>
    </>
  );
}
