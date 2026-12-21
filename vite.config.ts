import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const base = process.env.VITE_BASE_PATH || env.VITE_BASE_PATH || '/';
  return {
    base: base.endsWith('/') ? base : `${base}/`,
    plugins: [
      react(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: 'script',
        includeAssets: ['tchat-mark.svg'],
        manifest: false,
        workbox: {
          navigateFallback: '/tchat/offline.html',
          navigateFallbackAllowlist: [/^\/tchat\/(?:$|#)/],
          globPatterns: ['**/*.{js,css,html,svg,webmanifest}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
      }),
    ],
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return;
            if (id.includes('@supabase')) return 'supabase';
            if (id.includes('@tanstack')) return 'query';
            if (id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'react';
            if (id.includes('react-router') || id.includes('@remix-run')) return 'router';
            if (id.includes('i18next')) return 'i18n';
            if (id.includes('/zod/')) return 'validation';
            return 'vendor';
          },
        },
      },
    },
    test: {
      include: ['src/**/*.test.{ts,tsx}'],
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      css: true,
    },
  };
});
