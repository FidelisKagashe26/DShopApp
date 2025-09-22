import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  base: './',
  root: './src/renderer',
  build: {
    outDir: '../../dist/renderer',
    emptyOutDir: true
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, './src'),
      '@/components': resolve(__dirname, './src/renderer/components'),
      '@/pages': resolve(__dirname, './src/renderer/pages'),
      '@/services': resolve(__dirname, './src/services'),
      '@/types': resolve(__dirname, './src/shared/types'),
      '@/utils': resolve(__dirname, './src/shared/utils')
    }
  },
  optimizeDeps: {
    exclude: ['lucide-react']
  }
});