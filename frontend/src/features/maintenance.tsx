import { Badge, Button, Group, Modal, NumberInput, Select, Stack, Textarea, TextInput } from '@mantine/core';
import { useState } from 'react';
import { api } from '../api/client';
import { useApiMutation } from '../api/hooks';
import type { MaintenanceRecord, MaintenanceType } from '../api/types';
import { confirmAction } from '../components/confirm';
import {
  maintenanceStatusColor,
  maintenanceStatusLabel,
  maintenanceTypeLabel,
  statusLabel,
  toOptions,
} from '../i18n/tr';

const invalidate = [['maintenance'], ['asset'], ['assets'], ['dashboard']];

export function MaintenanceStatusBadge({ status }: { status: MaintenanceRecord['status'] }) {
  return (
    <Badge color={maintenanceStatusColor[status]} variant="light">
      {maintenanceStatusLabel[status]}
    </Badge>
  );
}

/** Bir cihaz için bakım/arıza kaydı açma penceresi */
export function OpenMaintenanceModal({
  assetId,
  opened,
  onClose,
}: {
  assetId: number;
  opened: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState({
    type: 'REPAIR' as MaintenanceType,
    title: '',
    description: '',
    vendor: '',
  });
  const m = useApiMutation(() => api.post(`/assets/${assetId}/maintenance`, form), {
    success: 'Bakım kaydı açıldı. Cihaz "Bakımda" durumuna alındı.',
    invalidate,
    onSuccess: () => {
      setForm({ type: 'REPAIR', title: '', description: '', vendor: '' });
      onClose();
    },
  });
  return (
    <Modal opened={opened} onClose={onClose} title="Bakım / arıza kaydı aç">
      <Stack>
        <Select
          label="Tür"
          data={toOptions(maintenanceTypeLabel)}
          value={form.type}
          onChange={(v) => setForm({ ...form, type: (v as MaintenanceType) ?? 'REPAIR' })}
          allowDeselect={false}
        />
        <TextInput
          label="Başlık"
          withAsterisk
          placeholder="Örn. Ekran kırık"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.currentTarget.value })}
        />
        <Textarea
          label="Açıklama"
          autosize
          minRows={2}
          value={form.description}
          onChange={(e) => setForm({ ...form, description: e.currentTarget.value })}
        />
        <TextInput
          label="Servis / tedarikçi"
          value={form.vendor}
          onChange={(e) => setForm({ ...form, vendor: e.currentTarget.value })}
        />
        <Group justify="flex-end">
          <Button
            loading={m.isPending}
            disabled={form.title.trim().length < 2}
            onClick={() => m.mutate(undefined)}
          >
            Kaydı aç
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

/** Açık bakım kaydını tamamlama / iptal etme düğmeleri */
export function MaintenanceActions({ record }: { record: MaintenanceRecord }) {
  const [opened, setOpened] = useState(false);
  const [form, setForm] = useState<{ resultStatus: string; resultNotes: string; cost: number | string }>({
    resultStatus: 'IN_STORAGE',
    resultNotes: '',
    cost: '',
  });
  const complete = useApiMutation(() => api.post(`/maintenance/${record.id}/complete`, form), {
    success: 'Bakım tamamlandı.',
    invalidate,
    onSuccess: () => setOpened(false),
  });
  const cancel = useApiMutation(() => api.post(`/maintenance/${record.id}/cancel`), {
    success: 'Bakım kaydı iptal edildi.',
    invalidate,
  });
  if (record.status !== 'OPEN') return null;

  const results = {
    IN_STORAGE: statusLabel.IN_STORAGE,
    FAULTY: statusLabel.FAULTY,
    RETIRED: statusLabel.RETIRED,
  };
  return (
    <>
      <Group gap={4} wrap="nowrap" justify="flex-end">
        <Button size="xs" onClick={() => setOpened(true)}>
          Tamamla
        </Button>
        <Button
          size="xs"
          variant="subtle"
          color="gray"
          onClick={() =>
            confirmAction({
              message: `Kayıt iptal edilecek ve cihaz önceki durumuna (${statusLabel[record.previousStatus]}) dönecek.`,
              confirm: 'İptal et',
              onConfirm: () => cancel.mutate(undefined),
            })
          }
        >
          İptal et
        </Button>
      </Group>
      <Modal opened={opened} onClose={() => setOpened(false)} title={`Bakımı tamamla: ${record.title}`}>
        <Stack>
          <Select
            label="Cihazın yeni durumu"
            data={toOptions(results)}
            value={form.resultStatus}
            onChange={(v) => setForm({ ...form, resultStatus: v ?? 'IN_STORAGE' })}
            allowDeselect={false}
          />
          <NumberInput
            label="Maliyet (TL)"
            min={0}
            decimalScale={2}
            thousandSeparator="."
            decimalSeparator=","
            value={form.cost}
            onChange={(v) => setForm({ ...form, cost: v })}
          />
          <Textarea
            label="Sonuç notu"
            autosize
            minRows={2}
            value={form.resultNotes}
            onChange={(e) => setForm({ ...form, resultNotes: e.currentTarget.value })}
          />
          <Group justify="flex-end">
            <Button loading={complete.isPending} onClick={() => complete.mutate(undefined)}>
              Tamamla
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
