import { unaPostulacion } from '../datos/postulaciones';
import { expect, test } from './fixtures';

test.describe('Búsqueda y filtros', () => {
  test.beforeEach(async ({ tablero }) => {
    await tablero.sembrar([
      unaPostulacion({ empresa: 'Logística Bogotá', cargo: 'Analista QA', modalidad: 'presencial' }),
      unaPostulacion({ empresa: 'Nube SAS', cargo: 'Desarrollador Java', modalidad: 'remoto' }),
      unaPostulacion({ empresa: 'Pagos Ágiles', cargo: 'Desarrollador React', modalidad: 'hibrido', etapa: 'entrevista' }),
    ]);
  });

  test('busca sin importar tildes ni mayúsculas', async ({ tablero }) => {
    await tablero.buscar('BOGOTA');
    await expect(tablero.page.locator('article.tarjeta h3')).toHaveText(['Analista QA']);

    await tablero.buscar('agiles');
    await expect(tablero.page.locator('article.tarjeta h3')).toHaveText(['Desarrollador React']);
  });

  test('busca por cargo en todas las columnas', async ({ tablero }) => {
    await tablero.buscar('desarrollador');
    await expect(tablero.page.locator('article.tarjeta')).toHaveCount(2);
    expect(await tablero.contador('entrevista')).toBe(1);
  });

  test('filtra por modalidad y combina con la búsqueda', async ({ tablero }) => {
    await tablero.filtrarModalidad('remoto');
    await expect(tablero.page.locator('article.tarjeta h3')).toHaveText(['Desarrollador Java']);

    await tablero.buscar('react');
    await expect(tablero.page.locator('article.tarjeta')).toHaveCount(0);
    await expect(tablero.columna('postulado')).toContainText('Sin postulaciones');

    await tablero.filtrarModalidad('todas');
    await expect(tablero.page.locator('article.tarjeta h3')).toHaveText(['Desarrollador React']);
  });

  test('filtrar no cambia las estadísticas ni lo guardado', async ({ tablero }) => {
    await tablero.buscar('java');
    await expect(tablero.resumen('total')).toHaveText('3');
    expect(await tablero.guardadas()).toHaveLength(3);
  });
});
