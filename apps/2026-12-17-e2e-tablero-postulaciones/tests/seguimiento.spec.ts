import { haceDias, HOY, unaPostulacion } from '../datos/postulaciones';
import { expect, test } from './fixtures';

/** El aviso depende de la fecha: el reloj del navegador está fijo en HOY (ver fixtures.ts). */
test.describe('Aviso de seguimiento (10 días sin cambios)', () => {
  test('aparece solo en procesos activos con 10 días o más', async ({ tablero }) => {
    await tablero.sembrar([
      unaPostulacion({ cargo: 'Hace 12 días', actualizada: haceDias(12) }),
      unaPostulacion({ cargo: 'Justo 10 días', etapa: 'entrevista', actualizada: haceDias(10) }),
      unaPostulacion({ cargo: 'Hace 9 días', actualizada: haceDias(9) }),
      unaPostulacion({ cargo: 'Oferta vieja', etapa: 'oferta', actualizada: haceDias(30) }),
      unaPostulacion({ cargo: 'Descartada vieja', etapa: 'descartado', actualizada: haceDias(30) }),
    ]);

    await expect(tablero.tarjeta('Hace 12 días')).toContainText('12 días sin cambios: escribe al reclutador');
    await expect(tablero.tarjeta('Justo 10 días')).toContainText('10 días sin cambios');
    await expect(tablero.tarjeta('Hace 9 días').locator('.aviso')).toHaveCount(0);
    await expect(tablero.tarjeta('Oferta vieja').locator('.aviso')).toHaveCount(0);
    await expect(tablero.tarjeta('Descartada vieja').locator('.aviso')).toHaveCount(0);
    await expect(tablero.resumen('seguimiento')).toHaveText('2');
  });

  test('mover la tarjeta de etapa reinicia el conteo', async ({ tablero }) => {
    await tablero.sembrar([unaPostulacion({ cargo: 'Olvidada', actualizada: haceDias(15) })]);
    await expect(tablero.resumen('seguimiento')).toHaveText('1');

    await tablero.moverConSelector('Olvidada', 'entrevista');

    await expect(tablero.tarjeta('Olvidada').locator('.aviso')).toHaveCount(0);
    await expect(tablero.resumen('seguimiento')).toHaveText('0');
  });

  test('el aviso aparece cuando pasan los días (adelantando el reloj)', async ({ tablero, page }) => {
    await tablero.sembrar([unaPostulacion({ cargo: 'Recién enviada', actualizada: HOY })]);
    await expect(tablero.tarjeta('Recién enviada').locator('.aviso')).toHaveCount(0);

    await page.clock.setFixedTime(new Date('2026-12-27T10:00:00-05:00'));
    await page.reload();

    await expect(tablero.tarjeta('Recién enviada')).toContainText('10 días sin cambios');
    await expect(tablero.resumen('seguimiento')).toHaveText('1');
  });
});
