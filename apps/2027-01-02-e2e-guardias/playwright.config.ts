import { defineConfig, devices } from '@playwright/test';

const enCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  globalSetup: './comprobar-apps.ts',
  fullyParallel: true,
  forbidOnly: enCI,
  retries: enCI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:5100',
    locale: 'es-CO',
    timezoneId: 'America/Bogota',
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'node ../../ecosistema/iniciar.mjs --solo turnos,guardias,bitacora,pago-guardias',
    url: 'http://localhost:5100',
    reuseExistingServer: !enCI,
    // Si se corre sin `npm run preparar`, aquí también se compila.
    timeout: 300_000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
  },
});
