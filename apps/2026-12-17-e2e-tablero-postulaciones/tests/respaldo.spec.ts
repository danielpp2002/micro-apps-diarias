import { unaPostulacion } from '../datos/postulaciones';
import { expect, test } from './fixtures';

test.describe('Respaldo en JSON', () => {
  test('exporta un archivo con la fecha y todas las postulaciones', async ({ tablero }) => {
    const lista = [unaPostulacion({ cargo: 'Dev .NET' }), unaPostulacion({ cargo: 'QA', etapa: 'oferta' })];
    await tablero.sembrar(lista);

    const { nombre, contenido } = await tablero.exportar();

    expect(nombre).toBe('postulaciones-2026-12-17.json');
    expect(JSON.parse(contenido)).toEqual(lista);
  });

  test('exportar e importar en otro navegador deja el mismo tablero', async ({ tablero, browser }) => {
    await tablero.abrir();
    await tablero.agregar({ empresa: 'Acme', cargo: 'Dev React', salario: '3800000' });
    await tablero.moverConSelector('Dev React', 'prueba-tecnica');
    const { contenido } = await tablero.exportar();

    // Un contexto nuevo es como otro navegador: localStorage vacío.
    const otroContexto = await browser.newContext();
    const otraPagina = await otroContexto.newPage();
    const { TableroPagina } = await import('../paginas/tablero.pagina');
    const otroTablero = new TableroPagina(otraPagina);
    await otroTablero.abrir();
    await expect(otroTablero.resumen('total')).toHaveText('0');

    await otroTablero.importar('respaldo.json', contenido);

    await expect(otroTablero.mensaje).toHaveText('Se importaron 1 postulaciones.');
    await expect(otroTablero.columna('prueba-tecnica')).toContainText('Dev React');
    expect(await otroTablero.guardadas()).toEqual(JSON.parse(contenido));
    await otroContexto.close();
  });

  test('importar reemplaza el tablero actual', async ({ tablero }) => {
    await tablero.sembrar([unaPostulacion({ cargo: 'Vieja' })]);

    await tablero.importar('respaldo.json', JSON.stringify([unaPostulacion({ cargo: 'Nueva' })]));

    await expect(tablero.tarjeta('Nueva')).toBeVisible();
    await expect(tablero.tarjeta('Vieja')).toHaveCount(0);
  });

  const archivosInvalidos = [
    { caso: 'no es JSON', contenido: 'esto no es json', error: 'El archivo no es un JSON válido.' },
    { caso: 'es un objeto y no una lista', contenido: '{"empresa":"Acme"}', error: 'El archivo no tiene el formato de un respaldo del tablero.' },
    {
      caso: 'tiene una etapa que no existe',
      contenido: JSON.stringify([unaPostulacion({ etapa: 'contratado' as never })]),
      error: 'El archivo no tiene el formato de un respaldo del tablero.',
    },
    {
      caso: 'tiene salario negativo',
      contenido: JSON.stringify([unaPostulacion({ salario: -5 })]),
      error: 'El archivo no tiene el formato de un respaldo del tablero.',
    },
  ];

  for (const { caso, contenido, error } of archivosInvalidos) {
    test(`un archivo que ${caso} muestra error y no borra nada`, async ({ tablero }) => {
      const actuales = [unaPostulacion({ cargo: 'Se queda' })];
      await tablero.sembrar(actuales);

      await tablero.importar('malo.json', contenido);

      await expect(tablero.mensaje).toHaveText(error);
      await expect(tablero.mensaje).toHaveClass(/error/);
      await expect(tablero.tarjeta('Se queda')).toBeVisible();
      expect(await tablero.guardadas()).toEqual(actuales);
    });
  }
});
