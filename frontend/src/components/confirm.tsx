import { Text } from '@mantine/core';
import { modals } from '@mantine/modals';
import { t } from '../i18n/tr';

/** Geri alınamayan işlemler için onay penceresi */
export function confirmAction(opts: {
  title?: string;
  message: string;
  confirm?: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  modals.openConfirmModal({
    title: opts.title ?? t.confirmTitle,
    children: <Text size="sm">{opts.message}</Text>,
    labels: { confirm: opts.confirm ?? 'Onayla', cancel: t.cancel },
    confirmProps: { color: opts.danger ? 'red' : undefined },
    onConfirm: opts.onConfirm,
  });
}
