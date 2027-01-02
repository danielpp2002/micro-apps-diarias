import { test as base } from '@playwright/test';
import { CambioPagina } from '../paginas/cambio.pagina';
import { PagoPagina } from '../paginas/pago.pagina';
import { TurnosPagina } from '../paginas/turnos.pagina';

/** Cada persona del recorrido abre su app en una pestaña. La bitácora va aparte, en el celular de cada quien. */
export const test = base.extend<{ cambio: CambioPagina; turnos: TurnosPagina; pago: PagoPagina }>({
  cambio: async ({ context }, use) => {
    const page = await context.newPage();
    // Víspera del plan: todas las guardias están por hacerse y se pueden cambiar.
    await page.clock.setFixedTime(new Date('2027-01-07T10:00:00-05:00'));
    await use(new CambioPagina(page));
  },
  turnos: async ({ context }, use) => use(new TurnosPagina(await context.newPage())),
  pago: async ({ context }, use) => use(new PagoPagina(await context.newPage())),
});

export { expect } from '@playwright/test';
