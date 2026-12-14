import {
  AppShell,
  Avatar,
  Burger,
  Group,
  Menu,
  NavLink,
  ScrollArea,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import {
  IconCategory,
  IconChevronDown,
  IconDashboard,
  IconDeviceLaptop,
  IconFileText,
  IconHistory,
  IconLogout,
  IconTableImport,
  IconTool,
  IconUser,
  IconUsers,
} from '@tabler/icons-react';
import { NavLink as RouterLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import type { Permission } from '../auth/permissions';
import { roleLabel, t } from '../i18n/tr';

type Item = { to: string; label: string; icon: typeof IconDashboard; perm?: Permission; staffOnly?: boolean };

const items: Item[] = [
  { to: '/', label: 'Dashboard', icon: IconDashboard, perm: 'dashboard:read' },
  { to: '/my-assets', label: 'Zimmetimdekiler', icon: IconUser },
  { to: '/assets', label: 'Cihazlar', icon: IconDeviceLaptop, staffOnly: true },
  { to: '/documents', label: 'Zimmet Belgeleri', icon: IconFileText, perm: 'documents:read' },
  { to: '/maintenance', label: 'Bakım / Arıza', icon: IconTool, perm: 'assets:export' },
  { to: '/import-export', label: 'İçe / Dışa Aktar', icon: IconTableImport, perm: 'assets:export' },
  { to: '/users', label: 'Kullanıcılar', icon: IconUsers, perm: 'users:read' },
  { to: '/catalog', label: 'Kategori & Lokasyon', icon: IconCategory, perm: 'catalog:write' },
  { to: '/audit', label: 'Denetim Kayıtları', icon: IconHistory, perm: 'audit:read' },
];

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();
  const { user, logout, can } = useAuth();
  const location = useLocation();

  // Rol bazlı görünürlük: çalışan yalnızca kendi zimmetlerini ve belgelerini görür
  const visible = items.filter(
    (i) => (!i.perm || can(i.perm)) && (!i.staffOnly || (user && user.role !== 'EMPLOYEE'))
  );

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 240, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" aria-label="Menü" />
            <IconDeviceLaptop size={22} />
            <Text fw={700}>{t.appName}</Text>
          </Group>
          <Menu position="bottom-end" withinPortal>
            <Menu.Target>
              <UnstyledButton>
                <Group gap="xs">
                  <Avatar size="sm" radius="xl" color="blue">
                    {user?.name.slice(0, 1)}
                  </Avatar>
                  <div style={{ lineHeight: 1.1 }}>
                    <Text size="sm" fw={500}>
                      {user?.name}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {user && roleLabel[user.role]}
                    </Text>
                  </div>
                  <IconChevronDown size={14} />
                </Group>
              </UnstyledButton>
            </Menu.Target>
            <Menu.Dropdown>
              <Menu.Label>{user?.email}</Menu.Label>
              <Menu.Item color="red" leftSection={<IconLogout size={14} />} onClick={logout}>
                Çıkış yap
              </Menu.Item>
            </Menu.Dropdown>
          </Menu>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="xs">
        <ScrollArea>
          {visible.map((i) => (
            <NavLink
              key={i.to}
              component={RouterLink}
              to={i.to}
              label={i.label}
              leftSection={<i.icon size={18} />}
              active={i.to === '/' ? location.pathname === '/' : location.pathname.startsWith(i.to)}
              onClick={close}
            />
          ))}
        </ScrollArea>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
