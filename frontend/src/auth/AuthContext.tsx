import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api, TOKEN_KEY } from '../api/client';
import type { User } from '../api/types';
import { can as canRole, type Permission } from './permissions';

type AuthState = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  can: (perm: Permission) => boolean;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  // Token durumu React state'inde tutulur; böylece girişten sonra arayüz hemen güncellenir
  const [hasToken, setHasToken] = useState(() => !!localStorage.getItem(TOKEN_KEY));

  const me = useQuery({
    queryKey: ['me'],
    queryFn: async () => (await api.get<User>('/auth/me')).data,
    enabled: hasToken,
    retry: false,
    staleTime: 5 * 60_000,
  });

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api.post<{ token: string; user: User }>('/auth/login', { email, password });
      localStorage.setItem(TOKEN_KEY, res.data.token);
      // Önceki oturumun verilerini at; 'me' sorgusu gözlemcisi kopmasın diye silinmez, üzerine yazılır
      qc.removeQueries({ predicate: (q) => q.queryKey[0] !== 'me' });
      qc.setQueryData(['me'], res.data.user);
      setHasToken(true);
      return res.data.user;
    },
    [qc]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setHasToken(false);
    qc.clear();
    window.location.assign('/login');
  }, [qc]);

  const user = hasToken ? (me.data ?? null) : null;
  const value = useMemo<AuthState>(
    () => ({
      user,
      loading: hasToken && me.isLoading,
      login,
      logout,
      can: (perm) => canRole(user?.role, perm),
    }),
    [user, hasToken, me.isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalı');
  return ctx;
}
