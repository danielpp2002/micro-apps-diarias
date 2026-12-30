/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // En desarrollo, la API de turnos corre sola en su puerto. En el ecosistema, la puerta hace este trabajo.
  server: {
    proxy: {
      '/apps/turnos': {
        target: 'http://localhost:8080',
        rewrite: (ruta) => ruta.replace(/^\/apps\/turnos/, ''),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/setupTests.ts'],
  },
});
