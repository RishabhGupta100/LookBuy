import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/** js-clipper ships as Latin-1; decode to UTF-8 so Vite/Rolldown can bundle it in the OCR worker. */
const jsClipperUtf8 = () => ({
  name: 'js-clipper-utf8',
  load(id) {
    if (id.replace(/\\/g, '/').endsWith('node_modules/js-clipper/clipper.js')) {
      return new TextDecoder('latin1').decode(readFileSync(id));
    }
    return null;
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
  return {
    plugins: [react(), jsClipperUtf8(), { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl) }],
    worker: { format: 'es', plugins: () => [jsClipperUtf8()] },
    optimizeDeps: { exclude: ['onnxruntime-web'] },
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
