import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The website passes these on to the API, so one address (localhost or an ngrok link) serves everything.
// changeOrigin stays off so the API can tell a public visitor from this computer (src/lib/otp.js in the backend repository).
const api = { target: 'http://localhost:4000', changeOrigin: false }

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, strictPort: true, allowedHosts: ['.ngrok-free.app', '.ngrok-free.dev', '.ngrok.app', '.ngrok.dev', '.ngrok.io'], proxy: { '/api/': api, '/uploads/': api } },
  build: {
    rolldownOptions: {
      output: {
        // Libraries change rarely, so returning visitors keep them cached between releases.
        codeSplitting: { groups: [{ name: 'vendor', test: /node_modules[\\/](react|react-dom|scheduler|react-router|react-router-dom|react-redux|@reduxjs|immer|axios)[\\/]/ }] },
      },
    },
  },
})
