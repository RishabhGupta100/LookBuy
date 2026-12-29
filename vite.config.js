import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
  return {
    plugins: [react(), { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl) }],
    server: {
      host: true,
      port: 5173,
      strictPort: true,
      // Tunnel used to open the dev site from other devices. Also list it in CLIENT_URL in backend/.env.
      allowedHosts: ['unedited-prone-drove.ngrok-free.dev'],
      proxy: { '/api': 'http://localhost:5000' },
    },
  };
});
