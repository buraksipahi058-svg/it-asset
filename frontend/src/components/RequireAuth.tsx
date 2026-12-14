import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import type { Permission } from '../auth/permissions';
import { PageLoader } from './ui';

/** Oturum ve (isteğe bağlı) yetki kontrolü yapan rota sarmalayıcısı */
export function RequireAuth({ children, perm }: { children: ReactNode; perm?: Permission }) {
  const { user, loading, can } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname)}`} replace />;
  if (perm && !can(perm)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
