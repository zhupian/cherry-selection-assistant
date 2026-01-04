import { resolve } from 'node:path';

import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [vue()],
  test: {
    exclude: ['dist/**', 'dist-electron/**', 'node_modules/**']
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        toolbar: resolve(__dirname, 'toolbar.html'),
        action: resolve(__dirname, 'action.html'),
        settings: resolve(__dirname, 'settings.html')
      }
    }
  }
});
