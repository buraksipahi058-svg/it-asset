import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { notifications } from '@mantine/notifications';
import { api, errorMessage } from './client';
import type {
  Asset,
  AssetDetail,
  AssignmentDocument,
  AuditLog,
  Category,
  Dashboard,
  Location,
  MaintenanceRecord,
  MyAssignment,
  Paginated,
  User,
} from './types';

type Params = Record<string, string | number | boolean | undefined | null>;
const clean = (p: Params) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== '' && v != null));

// ---------- Okuma ----------
export const useAssets = (params: Params) =>
  useQuery({
    queryKey: ['assets', params],
    queryFn: async () => (await api.get<Paginated<Asset>>('/assets', { params: clean(params) })).data,
    placeholderData: keepPreviousData,
  });

export const useAsset = (id: number | undefined) =>
  useQuery({
    queryKey: ['asset', id],
    queryFn: async () => (await api.get<AssetDetail>(`/assets/${id}`)).data,
    enabled: !!id,
  });

export const useAssetHistory = (id: number, enabled: boolean) =>
  useQuery({
    queryKey: ['asset', id, 'history'],
    queryFn: async () => (await api.get<AuditLog[]>(`/assets/${id}/history`)).data,
    enabled,
  });

export const useCategories = () =>
  useQuery({
    queryKey: ['categories'],
    queryFn: async () => (await api.get<Category[]>('/categories')).data,
  });

export const useLocations = () =>
  useQuery({ queryKey: ['locations'], queryFn: async () => (await api.get<Location[]>('/locations')).data });

export const useUsers = (params: Params = {}, enabled = true) =>
  useQuery({
    queryKey: ['users', params],
    queryFn: async () => (await api.get<Paginated<User>>('/users', { params: clean(params) })).data,
    placeholderData: keepPreviousData,
    enabled,
  });

export const useDashboard = () =>
  useQuery({ queryKey: ['dashboard'], queryFn: async () => (await api.get<Dashboard>('/dashboard')).data });

export const useDocuments = (params: Params) =>
  useQuery({
    queryKey: ['documents', params],
    queryFn: async () =>
      (await api.get<Paginated<AssignmentDocument>>('/user-assignments', { params: clean(params) })).data,
    placeholderData: keepPreviousData,
  });

export const useDocument = (id: number) =>
  useQuery({
    queryKey: ['document', id],
    queryFn: async () => (await api.get<AssignmentDocument>(`/user-assignments/${id}`)).data,
  });

export const useAuditLogs = (params: Params) =>
  useQuery({
    queryKey: ['audit', params],
    queryFn: async () => (await api.get<Paginated<AuditLog>>('/audit-logs', { params: clean(params) })).data,
    placeholderData: keepPreviousData,
  });

export const useMyAssignments = () =>
  useQuery({
    queryKey: ['my-assignments'],
    queryFn: async () => (await api.get<MyAssignment[]>('/assignments/mine')).data,
  });

export const useMaintenance = (params: Params) =>
  useQuery({
    queryKey: ['maintenance', params],
    queryFn: async () =>
      (await api.get<Paginated<MaintenanceRecord>>('/maintenance', { params: clean(params) })).data,
    placeholderData: keepPreviousData,
  });

export const useAssetMaintenance = (assetId: number, enabled = true) =>
  useQuery({
    queryKey: ['maintenance', 'asset', assetId],
    queryFn: async () => (await api.get<MaintenanceRecord[]>(`/assets/${assetId}/maintenance`)).data,
    enabled,
  });

// ---------- Yazma ----------
/**
 * Ortak mutation: başarıda bildirim gösterir ve ilgili sorguları yeniler,
 * hatada API'nin Türkçe mesajını gösterir.
 */
export function useApiMutation<TVars, TResult = unknown>(
  fn: (vars: TVars) => Promise<TResult>,
  opts: { success?: string; invalidate?: string[][]; onSuccess?: (r: TResult) => void } = {}
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      if (opts.success) notifications.show({ color: 'green', message: opts.success });
      opts.invalidate?.forEach((key) => qc.invalidateQueries({ queryKey: key }));
      opts.onSuccess?.(result);
    },
    onError: (err) =>
      notifications.show({ color: 'red', title: 'İşlem başarısız', message: errorMessage(err) }),
  });
}
