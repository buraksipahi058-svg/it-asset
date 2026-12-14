import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { AppLayout } from './components/AppLayout';
import { RequireAuth } from './components/RequireAuth';
import { EmptyState } from './components/ui';
import { AssetDetailPage } from './pages/AssetDetailPage';
import { AssetFormPage } from './pages/AssetFormPage';
import { AssetsListPage } from './pages/AssetsListPage';
import { AuditPage } from './pages/AuditPage';
import { CatalogPage } from './pages/CatalogPage';
import { DashboardPage } from './pages/DashboardPage';
import { DocumentDetailPage, DocumentsListPage } from './pages/DocumentsPages';
import { LoginPage } from './pages/LoginPage';
import { MyAssetsPage } from './pages/MyAssetsPage';
import { UsersPage } from './pages/UsersPage';
import { extraRoutes } from './pages/extraRoutes';

/** Ana sayfa: personel dashboard'u, çalışan kendi zimmetlerini görür */
function Home() {
  const { can } = useAuth();
  return can('dashboard:read') ? <DashboardPage /> : <Navigate to="/my-assets" replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route index element={<Home />} />
        <Route path="my-assets" element={<MyAssetsPage />} />
        <Route
          path="assets"
          element={
            <RequireAuth perm="assets:export">
              <AssetsListPage />
            </RequireAuth>
          }
        />
        <Route
          path="assets/new"
          element={
            <RequireAuth perm="assets:write">
              <AssetFormPage />
            </RequireAuth>
          }
        />
        <Route
          path="assets/:id/edit"
          element={
            <RequireAuth perm="assets:write">
              <AssetFormPage />
            </RequireAuth>
          }
        />
        <Route path="assets/:id" element={<AssetDetailPage />} />
        <Route path="documents" element={<DocumentsListPage />} />
        <Route path="documents/:id" element={<DocumentDetailPage />} />
        <Route
          path="users"
          element={
            <RequireAuth perm="users:read">
              <UsersPage />
            </RequireAuth>
          }
        />
        <Route
          path="catalog"
          element={
            <RequireAuth perm="catalog:write">
              <CatalogPage />
            </RequireAuth>
          }
        />
        <Route
          path="audit"
          element={
            <RequireAuth perm="audit:read">
              <AuditPage />
            </RequireAuth>
          }
        />
        {extraRoutes}
        <Route path="*" element={<EmptyState text="Sayfa bulunamadı." />} />
      </Route>
    </Routes>
  );
}
