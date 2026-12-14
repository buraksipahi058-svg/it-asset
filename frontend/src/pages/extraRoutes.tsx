import { Route } from 'react-router-dom';
import { RequireAuth } from '../components/RequireAuth';
import { ImportExportPage } from './ImportExportPage';
import { MaintenancePage } from './MaintenancePage';

// Faz 5 sayfaları
export const extraRoutes = [
  <Route
    key="maintenance"
    path="maintenance"
    element={
      <RequireAuth perm="assets:export">
        <MaintenancePage />
      </RequireAuth>
    }
  />,
  <Route
    key="import-export"
    path="import-export"
    element={
      <RequireAuth perm="assets:export">
        <ImportExportPage />
      </RequireAuth>
    }
  />,
];
