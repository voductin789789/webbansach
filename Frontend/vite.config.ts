import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const devBackend = process.env.BOOKSTORE_DEV_BACKEND || 'http://127.0.0.1:3000';

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' ? '/webbansach/' : '/',
  plugins: [react(), {
    name: 'bookstore-production-script-policy',
    transformIndexHtml(_html, context) {
      if (context.server) return [];
      return [{
        tag: 'meta',
        attrs: {
          'http-equiv': 'Content-Security-Policy',
          content: "script-src 'self'; object-src 'none'; base-uri 'self'",
        },
        injectTo: 'head-prepend',
      }];
    },
  }],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    proxy: { '/api': devBackend, '/uploads': devBackend },
  },
  preview: { host: '127.0.0.1' },
});

