/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // En desarrollo, las apps y el catálogo los pone la puerta (node ecosistema/iniciar.mjs).
  server: { proxy: { '/apps': 'http://localhost:5100', '/ecosistema': 'http://localhost:5100' } },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
  },
});
