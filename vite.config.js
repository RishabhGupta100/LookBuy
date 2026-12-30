import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

/** Lets the photo reader use several cores. Every page and file must be sent with these. See also vercel.json. */
const ISOLATED = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' };

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname, 'VITE_');
  const siteUrl = (env.VITE_SITE_URL || 'http://localhost:5173').replace(/\/$/, '');
  return {
    plugins: [react(), { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('__SITE_URL__', siteUrl) }],
    worker: { format: 'es' },
    build: { assetsInlineLimit: (file) => (file.endsWith('.onnx') ? false : undefined) },
    preview: { headers: ISOLATED, proxy: { '/api': 'http://localhost:5000' } },
    optimizeDeps: { exclude: ['onnxruntime-web'] },
    server: {
      host: true,
      headers: ISOLATED,
      port: 5173,
      strictPort: true,
      // Tunnel used to open the dev site from other devices. Also list it in CLIENT_URL in backend/.env.
      allowedHosts: ['unedited-prone-drove.ngrok-free.dev'],
      proxy: { '/api': 'http://localhost:5000' },
    },
  };
});
