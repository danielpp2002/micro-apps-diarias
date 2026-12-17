import { expect, test } from './fixtures';

/** Corre solo en el proyecto "movil" (Pixel 7): en pantalla táctil se usa el selector "Mover a". */
test.describe('En el celular @movil', () => {
  test('se puede registrar y avanzar una postulación', async ({ tablero }) => {
    await tablero.abrir();
    await tablero.agregar({ empresa: 'Acme', cargo: 'Dev Móvil', modalidad: 'Remoto' });
    await tablero.moverConSelector('Dev Móvil', 'oferta');

    await expect(tablero.columna('oferta')).toContainText('Dev Móvil');
    await expect(tablero.resumen('ofertas')).toHaveText('1');
  });

  test('el tablero no se desborda a lo ancho', async ({ tablero, page }) => {
    await tablero.abrir();
    const anchoDocumento = await page.evaluate(() => document.documentElement.scrollWidth);
    const anchoVentana = page.viewportSize()!.width;
    expect(anchoDocumento).toBeLessThanOrEqual(anchoVentana);
  });
});
