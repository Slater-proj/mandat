import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
export default defineConfig({
  plugins: [preact()],
  server: {
    host: true,
    port: 5173,
    proxy: { '/carte': 'http://localhost:8080', '/ws': { target: 'ws://localhost:8080', ws: true } },
  },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
});
