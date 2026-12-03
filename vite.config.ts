import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Production site is a GitHub Pages project site:
// https://iaintsurya.github.io/anyforyou/
// Base must be '/anyforyou/' so all assets resolve under the project URL.
// During local development '/' keeps the dev server at the root.
export default defineConfig({
  plugins: [react()],
  base: process.env.NODE_ENV === 'production' ? '/anyforyou/' : '/',
  build: {
    outDir: 'dist',
    sourcemap: true,
    rollupOptions: {
      output: {
        chunkFileNames: 'assets/[name].[hash].js',
        entryFileNames: 'assets/[name].[hash].js',
        assetFileNames: 'assets/[name].[hash].[ext]',
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
  },
  server: {
    port: 5173,
  },
});
