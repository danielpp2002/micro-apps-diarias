import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { SEMANA_DE_REYES } from '../datos/equipo';
import { BitacoraPagina } from '../paginas/bitacora.pagina';
import { expect, test } from './base';

async function problemas(page: Page): Promise<string[]> {
  // Sin un fondo declarado, axe supone blanco también en modo oscuro. Canvas es el que de verdad pinta el navegador.
  await page.addStyleTag({ content: 'html { background: Canvas; }' });
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
}

test.describe('Accesibilidad (WCAG 2.1 AA) con datos en pantalla', () => {
  for (const colorScheme of ['light', 'dark'] as const) {
    test.describe(`modo ${colorScheme === 'light' ? 'claro' : 'oscuro'}`, () => {
      test.use({ colorScheme });

      test('Turnos de soporte', async ({ turnos }) => {
        await turnos.planificar(SEMANA_DE_REYES);
        expect(await problemas(turnos.page)).toEqual([]);
      });

      test('Cambio de guardia y Pago de guardias', async ({ cambio, pago }) => {
        await cambio.abrir();
        await cambio.planificar(SEMANA_DE_REYES);
        await cambio.intercambiar('domingo 10 de ene');
        expect.soft(await problemas(cambio.page)).toEqual([]);
        await cambio.page.setViewportSize({ width: 390, height: 844 }); // Aquí el calendario pasa a ser una lista.
        expect.soft(await problemas(cambio.page)).toEqual([]);

        await pago.cargarCalendario(await cambio.exportar());
        await pago.calcular();
        expect.soft(await problemas(pago.page)).toEqual([]);
      });

      test('Bitácora de guardia', async ({ browser }) => {
        const celular = await BitacoraPagina.enCelular(browser, '2027-01-14T12:00');
        await celular.page.emulateMedia({ colorScheme });
        await celular.agregarAMano({ inicio: '2027-01-12T18:00', fin: '2027-01-12T19:00' });
        expect.soft(await problemas(celular.page)).toEqual([]);
        await celular.entregar('Ana');
        expect.soft(await problemas(celular.page)).toEqual([]);
      });
    });
  }
});
