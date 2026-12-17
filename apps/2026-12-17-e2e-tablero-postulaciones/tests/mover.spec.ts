import { haceDias, HOY, unaPostulacion } from '../datos/postulaciones';
import { expect, test } from './fixtures';

test.describe('Mover tarjetas entre etapas', () => {
  test.beforeEach(async ({ tablero }) => {
    await tablero.sembrar([
      unaPostulacion({ cargo: 'Dev Angular', empresa: 'Acme', actualizada: haceDias(3) }),
      unaPostulacion({ cargo: 'QA Manual', empresa: 'Beta' }),
    ]);
  });

  test('con el selector "Mover a" (teclado o pantalla táctil)', async ({ tablero }) => {
    await tablero.moverConSelector('Dev Angular', 'entrevista');

    await expect(tablero.columna('entrevista')).toContainText('Dev Angular');
    await expect(tablero.columna('postulado')).not.toContainText('Dev Angular');
    expect(await tablero.contador('entrevista')).toBe(1);
    await expect(tablero.resumen('tasa')).toHaveText('50%');

    const guardada = (await tablero.guardadas()).find((p) => p.cargo === 'Dev Angular');
    expect(guardada).toMatchObject({ etapa: 'entrevista', actualizada: HOY });
  });

  test('arrastrando con el mouse (drag and drop real)', async ({ tablero }) => {
    await tablero.arrastrar('QA Manual', 'prueba-tecnica');

    await expect(tablero.columna('prueba-tecnica')).toContainText('QA Manual');
    expect(await tablero.contador('postulado')).toBe(1);
    expect((await tablero.guardadas()).find((p) => p.cargo === 'QA Manual')?.etapa).toBe('prueba-tecnica');
  });

  test('soltar en la misma columna no cambia la fecha de actualización', async ({ tablero }) => {
    await tablero.arrastrar('Dev Angular', 'postulado');

    expect((await tablero.guardadas()).find((p) => p.cargo === 'Dev Angular')?.actualizada).toBe(haceDias(3));
  });

  test('las estadísticas reflejan ofertas y descartes', async ({ tablero }) => {
    await tablero.moverConSelector('Dev Angular', 'oferta');
    await tablero.moverConSelector('QA Manual', 'descartado');

    await expect(tablero.resumen('ofertas')).toHaveText('1');
    await expect(tablero.resumen('activas')).toHaveText('0');
    await expect(tablero.resumen('tasa')).toHaveText('50%');
    await expect(tablero.columna('postulado')).toContainText('Sin postulaciones');
  });

  test('eliminar quita la tarjeta y avisa', async ({ tablero }) => {
    await tablero.eliminar('QA Manual');

    await expect(tablero.tarjeta('QA Manual')).toHaveCount(0);
    await expect(tablero.mensaje).toHaveText('Eliminada: QA Manual en Beta.');
    await expect(tablero.resumen('total')).toHaveText('1');
  });
});
