import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    host: '0.0.0.0',
    allowedHosts: ['ad7a-103-172-87-34.ngrok-free.app'],
    proxy: {
      '/api': {
        target: 'http://localhost:5001',
        timeout: 300000,       // 5 min (LLM can be slow during indexing)
        proxyTimeout: 300000,
      },
    },
  },
});
