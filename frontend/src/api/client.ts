import axios, { AxiosError } from 'axios';

export const TOKEN_KEY = 'itasset.token';

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? '/api/v1' });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Oturum düştüyse (401) giriş sayfasına yönlendir
api.interceptors.response.use(
  (res) => res,
  (error: AxiosError) => {
    const isLogin = error.config?.url?.includes('/auth/login');
    if (error.response?.status === 401 && !isLogin) {
      localStorage.removeItem(TOKEN_KEY);
      if (!window.location.pathname.startsWith('/login')) {
        const next = encodeURIComponent(window.location.pathname + window.location.search);
        window.location.assign(`/login?next=${next}`);
      }
    }
    return Promise.reject(error);
  }
);

/** API hata mesajını kullanıcıya gösterilecek Türkçe metne çevirir. */
export function errorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const data = err.response?.data as
      { error?: string; details?: { field: string; message: string }[] } | undefined;
    if (data?.details?.length) {
      return `${data.error ?? 'Geçersiz veri'}: ${data.details.map((d) => d.message).join(', ')}`;
    }
    if (data?.error) return data.error;
    if (!err.response) return 'Sunucuya ulaşılamıyor. Bağlantınızı kontrol edin.';
  }
  return 'Beklenmeyen bir hata oluştu.';
}

/** PDF/Excel gibi dosyaları token ile indirir. */
export async function downloadFile(url: string, fallbackName: string) {
  const res = await api.get(url, { responseType: 'blob' });
  const disposition = String(res.headers['content-disposition'] ?? '');
  const match = /filename="?([^";]+)"?/.exec(disposition);
  const href = URL.createObjectURL(res.data as Blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = match?.[1] ?? fallbackName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** Form verisini (dosyalar dahil) multipart'a çevirir. */
export function toFormData(values: Record<string, unknown>, files: Record<string, File[]> = {}) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    if (v === undefined || v === null) continue;
    if (v instanceof Date) fd.append(k, v.toISOString());
    else if (Array.isArray(v)) fd.append(k, v.join(','));
    else fd.append(k, String(v));
  }
  for (const [field, list] of Object.entries(files)) list.forEach((f) => fd.append(field, f));
  return fd;
}
