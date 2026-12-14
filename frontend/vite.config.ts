import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Geliştirmede /api istekleri backend'e yönlendirilir (aynı origin: CORS ve imzalı
// dosya URL'leri sorunsuz çalışır). Docker'da hedef: http://backend:3000
const target = process.env.VITE_PROXY_TARGET ?? 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5173,
    // Windows/macOS üzerinde Docker volume'ları dosya değişikliği bildirmez; konteynerde yoklama kullanılır
    watch: process.env.VITE_USE_POLLING === 'true' ? { usePolling: true, interval: 300 } : undefined,
    proxy: { '/api': { target, changeOrigin: true } },
  },
  preview: { proxy: { '/api': { target, changeOrigin: true } } },
});
