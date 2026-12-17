import { test as base } from '@playwright/test';
import { HOY } from '../datos/postulaciones';
import { TableroPagina } from '../paginas/tablero.pagina';

/**
 * Fixture compartida: cada test arranca con el reloj del navegador fijo en HOY
 * (los avisos de seguimiento dependen de la fecha) y con el Page Object listo.
 * Playwright crea un contexto nuevo por test, así que localStorage siempre empieza vacío.
 */
export const test = base.extend<{ tablero: TableroPagina }>({
  tablero: async ({ page }, usar) => {
    await page.clock.setFixedTime(new Date(`${HOY}T10:00:00-05:00`));
    await usar(new TableroPagina(page));
  },
});

export { expect } from '@playwright/test';
