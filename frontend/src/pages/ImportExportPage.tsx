import {
  Alert,
  Button,
  Card,
  Checkbox,
  FileInput,
  Group,
  List,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { IconDownload, IconFileSpreadsheet, IconUpload } from '@tabler/icons-react';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { api, downloadFile, errorMessage } from '../api/client';
import type { ImportResult } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { PageHeader } from '../components/ui';
import { notifications } from '@mantine/notifications';

export function ImportExportPage() {
  const { can } = useAuth();
  return (
    <>
      <PageHeader
        title="İçe / dışa aktar"
        description="Cihazları Excel veya CSV ile toplu ekleyin ya da listeyi indirin"
      />
      <SimpleGrid cols={{ base: 1, lg: 2 }}>
        <ExportCard />
        {can('assets:write') && <ImportCard />}
      </SimpleGrid>
    </>
  );
}

const notifyError = (e: unknown) =>
  notifications.show({ color: 'red', title: 'İşlem başarısız', message: errorMessage(e) });

function ExportCard() {
  const [format, setFormat] = useState('xlsx');
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await downloadFile(`/assets/export?format=${format}`, `cihazlar.${format}`);
    } catch (e) {
      notifyError(e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card withBorder radius="md">
      <Title order={4} mb="xs">
        Dışa aktar
      </Title>
      <Text size="sm" c="dimmed" mb="md">
        Silinmemiş tüm cihazlar; etiket, durum ve zimmetli kişi bilgisiyle. Filtreli liste için Cihazlar
        sayfasındaki indirme düğmesini kullanın.
      </Text>
      <Group>
        <SegmentedControl
          value={format}
          onChange={setFormat}
          data={[
            { value: 'xlsx', label: 'Excel' },
            { value: 'csv', label: 'CSV' },
          ]}
        />
        <Button leftSection={<IconDownload size={16} />} loading={busy} onClick={run}>
          İndir
        </Button>
      </Group>
    </Card>
  );
}

function ImportCard() {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [createMissing, setCreateMissing] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async (dryRun: boolean) => {
    if (!file) return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post<ImportResult>('/assets/import', fd, { params: { dryRun, createMissing } });
      setResult(res.data);
      if (!dryRun) {
        notifications.show({ color: 'green', message: `${res.data.imported} cihaz eklendi.` });
        ['assets', 'dashboard', 'categories', 'locations'].forEach((k) =>
          qc.invalidateQueries({ queryKey: [k] })
        );
        setFile(null);
      }
    } catch (e) {
      // Hatalı satırlar 400 ile döner; raporu göster
      const data = (e as { response?: { data?: ImportResult } }).response?.data;
      if (data && Array.isArray(data.errors)) setResult(data);
      else notifyError(e);
    } finally {
      setBusy(false);
    }
  };

  const ready = result && result.dryRun && result.errors.length === 0 && result.validRows > 0;

  return (
    <Card withBorder radius="md">
      <Title order={4} mb="xs">
        İçe aktar
      </Title>
      <Stack>
        <Text size="sm" c="dimmed">
          1) Şablonu indirip doldurun. 2) Dosyayı seçip <b>Kontrol et</b>'e basın. 3) Hata yoksa{' '}
          <b>İçe aktar</b> ile kaydedin. Bir satırda bile hata varsa hiçbir kayıt eklenmez.
        </Text>
        <Group>
          <Button
            variant="default"
            leftSection={<IconFileSpreadsheet size={16} />}
            onClick={() =>
              downloadFile('/assets/import/template', 'cihaz-ice-aktarma-sablonu.xlsx').catch(notifyError)
            }
          >
            Şablonu indir
          </Button>
        </Group>
        <FileInput
          label="Dosya (.xlsx veya .csv, en fazla 5 MB)"
          placeholder="Dosya seçin"
          accept=".xlsx,.csv"
          value={file}
          onChange={(f) => {
            setFile(f);
            setResult(null);
          }}
          clearable
        />
        <Checkbox
          label="Sistemde olmayan kategori ve lokasyonları otomatik oluştur"
          checked={createMissing}
          onChange={(e) => {
            setCreateMissing(e.currentTarget.checked);
            setResult(null);
          }}
        />
        <Group>
          <Button variant="light" disabled={!file} loading={busy} onClick={() => send(true)}>
            Kontrol et
          </Button>
          <Button
            leftSection={<IconUpload size={16} />}
            disabled={!ready}
            loading={busy}
            onClick={() => send(false)}
          >
            İçe aktar {ready ? `(${result.validRows})` : ''}
          </Button>
        </Group>
        {result && <ImportReport result={result} />}
      </Stack>
    </Card>
  );
}

function ImportReport({ result }: { result: ImportResult }) {
  if (!result.dryRun && result.imported > 0) {
    return (
      <Alert color="green" title="İçe aktarma tamamlandı">
        {result.imported} cihaz eklendi.
      </Alert>
    );
  }
  return (
    <Stack gap="xs">
      <Alert
        color={result.errors.length ? 'red' : 'green'}
        title={result.errors.length ? `${result.errors.length} satırda hata var` : 'Dosya hazır'}
      >
        Toplam {result.totalRows} satır, {result.validRows} satır geçerli.
        {(result.newCategories.length > 0 || result.newLocations.length > 0) && (
          <List size="sm" mt="xs">
            {result.newCategories.length > 0 && (
              <List.Item>Oluşturulacak kategoriler: {result.newCategories.join(', ')}</List.Item>
            )}
            {result.newLocations.length > 0 && (
              <List.Item>Oluşturulacak lokasyonlar: {result.newLocations.join(', ')}</List.Item>
            )}
          </List>
        )}
      </Alert>
      {result.errors.length > 0 && (
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th w={70}>Satır</Table.Th>
              <Table.Th>Hata</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {result.errors.slice(0, 100).map((e) => (
              <Table.Tr key={e.row}>
                <Table.Td>{e.row}</Table.Td>
                <Table.Td>{e.message}</Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
