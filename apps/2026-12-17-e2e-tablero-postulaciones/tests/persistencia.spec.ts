import { unaPostulacion } from '../datos/postulaciones';
import { CLAVE_ALMACENAMIENTO } from '../paginas/tablero.pagina';
import { expect, test } from './fixtures';

test.describe('Persistencia en localStorage', () => {
  test('lo agregado y movido sigue ahí al recargar', async ({ tablero, page }) => {
    await tablero.abrir();
    await tablero.agregar({ empresa: 'Acme', cargo: 'Dev Java' });
    await tablero.moverConSelector('Dev Java', 'entrevista');

    await page.reload();

    await expect(tablero.columna('entrevista')).toContainText('Dev Java');
  });

  test('lo eliminado no vuelve al recargar', async ({ tablero, page }) => {
    await tablero.sembrar([unaPostulacion({ cargo: 'Borrar' }), unaPostulacion({ cargo: 'Dejar' })]);
    await tablero.eliminar('Borrar');

    await page.reload();

    await expect(tablero.tarjeta('Borrar')).toHaveCount(0);
    await expect(tablero.tarjeta('Dejar')).toBeVisible();
  });

  test('datos dañados en localStorage no rompen la app', async ({ tablero, page }) => {
    await page.goto('/');
    await page.evaluate((clave) => localStorage.setItem(clave, '{roto'), CLAVE_ALMACENAMIENTO);

    await tablero.abrir();

    await expect(tablero.resumen('total')).toHaveText('0');
    await tablero.agregar({ empresa: 'Acme', cargo: 'Sigue funcionando' });
    await expect(tablero.tarjeta('Sigue funcionando')).toBeVisible();
  });

  test('descarta solo los registros inválidos y conserva los buenos', async ({ tablero, page }) => {
    await page.goto('/');
    const mezcla = [unaPostulacion({ cargo: 'Válida' }), { empresa: 'Sin cargo' }, null];
    await page.evaluate(([clave, datos]) => localStorage.setItem(clave, datos), [CLAVE_ALMACENAMIENTO, JSON.stringify(mezcla)] as const);

    await tablero.abrir();

    await expect(tablero.resumen('total')).toHaveText('1');
    await expect(tablero.tarjeta('Válida')).toBeVisible();
  });
});
