import { Alert, Button, Center, Paper, PasswordInput, Stack, TextInput, Title, Text } from '@mantine/core';
import { IconDeviceLaptop } from '@tabler/icons-react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useState } from 'react';
import { z } from 'zod';
import { errorMessage } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n/tr';

const schema = z.object({
  email: z.string().trim().email('Geçerli bir e-posta girin.'),
  password: z.string().min(1, 'Şifre zorunludur.'),
});
type Form = z.infer<typeof schema>;

export function LoginPage() {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<Form>({ resolver: zodResolver(schema) });

  const next = params.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null;
  if (user) return <Navigate to={safeNext ?? '/'} replace />;

  const onSubmit = async (v: Form) => {
    setError(null);
    try {
      const u = await login(v.email, v.password);
      navigate(safeNext ?? (u.role === 'EMPLOYEE' ? '/my-assets' : '/'), { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Center mih="100vh" bg="gray.0">
      <Paper withBorder shadow="sm" p="xl" radius="md" w={380}>
        <form onSubmit={handleSubmit(onSubmit)}>
          <Stack>
            <Stack gap={4} align="center">
              <IconDeviceLaptop size={36} />
              <Title order={3}>{t.appName}</Title>
              <Text c="dimmed" size="sm">
                Demirbaş ve zimmet yönetimi
              </Text>
            </Stack>
            {error && <Alert color="red">{error}</Alert>}
            <TextInput
              label="E-posta"
              autoComplete="username"
              {...register('email')}
              error={formState.errors.email?.message}
            />
            <PasswordInput
              label="Şifre"
              autoComplete="current-password"
              {...register('password')}
              error={formState.errors.password?.message}
            />
            <Button type="submit" loading={formState.isSubmitting} fullWidth>
              Giriş yap
            </Button>
          </Stack>
        </form>
      </Paper>
    </Center>
  );
}
