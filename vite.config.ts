import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { cwd } from 'node:process';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, cwd(), 'VITE_');
  const proxyTarget = env.VITE_DEV_API_PROXY_TARGET?.trim();
  if (proxyTarget) {
    const target = new URL(proxyTarget);
    if (!['http:', 'https:'].includes(target.protocol) || target.username || target.password || target.pathname !== '/' || target.search || target.hash) {
      throw new Error('VITE_DEV_API_PROXY_TARGET must be an HTTP(S) origin without credentials.');
    }
  }
  return {
    plugins: [react()],
    server: {
      host: '127.0.0.1', port: 5173,
      ...(proxyTarget ? { proxy: { '/api': { target: proxyTarget, changeOrigin: false } } } : {}),
    },
  };
});
