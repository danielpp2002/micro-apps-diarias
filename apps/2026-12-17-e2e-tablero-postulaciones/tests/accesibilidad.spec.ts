import AxeBuilder from '@axe-core/playwright';
import { haceDias, unaPostulacion } from '../datos/postulaciones';
import { expect, test } from './fixtures';

/** Revisión automática con axe-core (reglas WCAG 2.1 A y AA). */
test.describe('Accesibilidad', () => {
  const revisar = (page: import('@playwright/test').Page) =>
    new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();

  test('el tablero vacío no tiene violaciones WCAG A/AA', async ({ tablero, page }) => {
    await tablero.abrir();
    const { violations } = await revisar(page);
    expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });

  test('con tarjetas, avisos y errores tampoco', async ({ tablero, page }) => {
    await tablero.sembrar([
      unaPostulacion({ cargo: 'Con salario', salario: 4_000_000, enlace: 'https://example.com' }),
      unaPostulacion({ cargo: 'Con aviso', actualizada: haceDias(12) }),
      unaPostulacion({ cargo: 'En oferta', etapa: 'oferta' }),
    ]);
    await tablero.formulario.getByRole('button', { name: 'Agregar' }).click();
    await expect(tablero.formulario.getByText('La empresa es obligatoria.')).toBeVisible();

    const { violations } = await revisar(page);
    expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
});
