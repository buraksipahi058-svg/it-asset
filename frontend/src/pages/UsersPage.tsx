import {
  Badge,
  Button,
  Card,
  Group,
  Modal,
  PasswordInput,
  Select,
  Stack,
  Switch,
  Table,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue, useDisclosure } from '@mantine/hooks';
import { IconPlus, IconSearch } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { useEffect, useState } from 'react';
import { z } from 'zod';
import { api } from '../api/client';
import { useApiMutation, useUsers } from '../api/hooks';
import type { Role, User } from '../api/types';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, PageHeader, Pager } from '../components/ui';
import { confirmAction } from '../components/confirm';
import { roleLabel, t, toOptions } from '../i18n/tr';

const PAGE_SIZE = 20;

export function UsersPage() {
  const { can, user: me } = useAuth();
  const [q, setQ] = useState('');
  const [dq] = useDebouncedValue(q, 350);
  const [page, setPage] = useState(1);
  const [role, setRole] = useState<string | null>(null);
  const { data } = useUsers({ q: dq, role, page, pageSize: PAGE_SIZE });
  const [editing, setEditing] = useState<User | null>(null);
  const [opened, modal] = useDisclosure();
  const write = can('users:write');

  const del = useApiMutation((id: number) => api.delete(`/users/${id}`), {
    success: 'Kullanıcı silindi.',
    invalidate: [['users']],
  });

  return (
    <>
      <PageHeader
        title="Kullanıcılar"
        actions={
          write && (
            <Button
              leftSection={<IconPlus size={16} />}
              onClick={() => {
                setEditing(null);
                modal.open();
              }}
            >
              Yeni kullanıcı
            </Button>
          )
        }
      />
      <Card withBorder radius="md">
        <Group mb="md" grow>
          <TextInput
            leftSection={<IconSearch size={16} />}
            placeholder="Ad, e-posta, departman"
            value={q}
            onChange={(e) => {
              setQ(e.currentTarget.value);
              setPage(1);
            }}
          />
          <Select
            placeholder="Rol"
            data={toOptions(roleLabel)}
            value={role}
            onChange={(v) => {
              setRole(v);
              setPage(1);
            }}
            clearable
          />
        </Group>
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Ad soyad</Table.Th>
              <Table.Th>E-posta</Table.Th>
              <Table.Th>Departman</Table.Th>
              <Table.Th>Rol</Table.Th>
              <Table.Th>Durum</Table.Th>
              {write && <Table.Th />}
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {data?.data.map((u) => (
              <Table.Tr key={u.id}>
                <Table.Td>{u.name}</Table.Td>
                <Table.Td>{u.email}</Table.Td>
                <Table.Td>{u.department ?? '-'}</Table.Td>
                <Table.Td>
                  <Badge variant="light">{roleLabel[u.role]}</Badge>
                </Table.Td>
                <Table.Td>
                  {u.isActive ? <Badge color="green">Aktif</Badge> : <Badge color="gray">Pasif</Badge>}
                </Table.Td>
                {write && (
                  <Table.Td>
                    <Group gap={4} justify="flex-end" wrap="nowrap">
                      <Button
                        size="xs"
                        variant="light"
                        onClick={() => {
                          setEditing(u);
                          modal.open();
                        }}
                      >
                        {t.edit}
                      </Button>
                      {u.id !== me?.id && (
                        <Button
                          size="xs"
                          variant="subtle"
                          color="red"
                          onClick={() =>
                            confirmAction({
                              message: `${u.name} silinecek.`,
                              danger: true,
                              confirm: 'Sil',
                              onConfirm: () => del.mutate(u.id),
                            })
                          }
                        >
                          {t.delete}
                        </Button>
                      )}
                    </Group>
                  </Table.Td>
                )}
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        {data && data.data.length === 0 && <EmptyState />}
        {data && <Pager page={page} pageSize={PAGE_SIZE} total={data.total} onChange={setPage} />}
      </Card>
      <UserModal opened={opened} onClose={modal.close} user={editing} />
    </>
  );
}

const baseSchema = z.object({
  name: z.string().trim().min(2, 'Ad soyad en az 2 karakter olmalıdır.'),
  email: z.string().trim().email('Geçerli bir e-posta girin.'),
  department: z.string().optional(),
  role: z.enum(['ADMIN', 'IT_STAFF', 'AUDITOR', 'EMPLOYEE']),
  isActive: z.boolean(),
  password: z.string().optional(),
});

function UserModal({ opened, onClose, user }: { opened: boolean; onClose: () => void; user: User | null }) {
  const schema = baseSchema.refine(
    (v) => (user ? !v.password || v.password.length >= 8 : (v.password ?? '').length >= 8),
    {
      path: ['password'],
      message: 'Şifre en az 8 karakter olmalıdır.',
    }
  );
  type Form = z.infer<typeof baseSchema>;
  const { register, handleSubmit, control, reset, formState } = useForm<Form>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    if (opened)
      reset(
        user
          ? {
              name: user.name,
              email: user.email,
              department: user.department ?? '',
              role: user.role,
              isActive: user.isActive,
              password: '',
            }
          : { name: '', email: '', department: '', role: 'EMPLOYEE', isActive: true, password: '' }
      );
  }, [opened, user, reset]);

  const m = useApiMutation(
    (v: Form) => {
      const body = { ...v, department: v.department || null, password: v.password || undefined };
      return user ? api.put(`/users/${user.id}`, body) : api.post('/users', body);
    },
    {
      success: user ? 'Kullanıcı güncellendi.' : 'Kullanıcı oluşturuldu.',
      invalidate: [['users']],
      onSuccess: onClose,
    }
  );

  return (
    <Modal opened={opened} onClose={onClose} title={user ? 'Kullanıcıyı düzenle' : 'Yeni kullanıcı'}>
      <form onSubmit={handleSubmit((v) => m.mutate(v))}>
        <Stack>
          <TextInput
            label="Ad soyad"
            withAsterisk
            {...register('name')}
            error={formState.errors.name?.message}
          />
          <TextInput
            label="E-posta"
            withAsterisk
            {...register('email')}
            error={formState.errors.email?.message}
          />
          <TextInput label="Departman" {...register('department')} />
          <Controller
            control={control}
            name="role"
            render={({ field }) => (
              <Select
                label="Rol"
                data={toOptions(roleLabel)}
                value={field.value}
                onChange={(v) => field.onChange((v as Role) ?? 'EMPLOYEE')}
                allowDeselect={false}
              />
            )}
          />
          <PasswordInput
            label={user ? 'Yeni şifre (değiştirmek için)' : 'Şifre'}
            withAsterisk={!user}
            autoComplete="new-password"
            {...register('password')}
            error={formState.errors.password?.message}
          />
          <Controller
            control={control}
            name="isActive"
            render={({ field }) => (
              <Switch
                label="Aktif"
                checked={field.value}
                onChange={(e) => field.onChange(e.currentTarget.checked)}
              />
            )}
          />
          <Group justify="flex-end">
            <Button type="submit" loading={m.isPending}>
              {t.save}
            </Button>
          </Group>
        </Stack>
      </form>
    </Modal>
  );
}
