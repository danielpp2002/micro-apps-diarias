import { HOY } from '../datos/postulaciones';
import { expect, test } from './fixtures';

test.describe('Agregar una postulación', () => {
  test('aparece en la columna Postulado con todos sus datos', async ({ tablero }) => {
    await tablero.abrir();
    await tablero.agregar({
      empresa: 'Banco Andino',
      cargo: 'Desarrollador .NET Junior',
      modalidad: 'Híbrido',
      salario: '4500000',
      enlace: 'https://empleos.example.com/123',
    });

    const tarjeta = tablero.tarjeta('Desarrollador .NET Junior');
    await expect(tablero.columna('postulado')).toContainText('Desarrollador .NET Junior');
    await expect(tarjeta).toContainText('Banco Andino · Híbrido');
    await expect(tarjeta).toContainText(/\$\s?4\.500\.000/);
    await expect(tarjeta.getByRole('link', { name: 'Ver vacante' })).toHaveAttribute(
      'href',
      'https://empleos.example.com/123',
    );
    await expect(tablero.mensaje).toHaveText('Agregada: Desarrollador .NET Junior en Banco Andino.');
    expect(await tablero.contador('postulado')).toBe(1);
    await expect(tablero.resumen('total')).toHaveText('1');
    await expect(tablero.resumen('activas')).toHaveText('1');
  });

  test('limpia el formulario pero conserva la modalidad elegida', async ({ tablero }) => {
    await tablero.abrir();
    await tablero.agregar({ empresa: 'Acme', cargo: 'QA Analyst', modalidad: 'Presencial' });

    await expect(tablero.campo('Empresa')).toHaveValue('');
    await expect(tablero.campo('Cargo')).toHaveValue('');
    await expect(tablero.campo('Modalidad')).toHaveValue('presencial');
    await expect(tablero.campo('Fecha de postulación')).toHaveValue(HOY);
  });

  test('quita espacios sobrantes y guarda en localStorage', async ({ tablero }) => {
    await tablero.abrir();
    await tablero.agregar({ empresa: '  Fintech SAS  ', cargo: '  Dev Java  ' });

    const [guardada] = await tablero.guardadas();
    expect(guardada).toMatchObject({
      empresa: 'Fintech SAS',
      cargo: 'Dev Java',
      etapa: 'postulado',
      salario: null,
      enlace: null,
      fechaPostulacion: HOY,
      actualizada: HOY,
    });
  });

  test('las más recientes quedan arriba', async ({ tablero }) => {
    await tablero.abrir();
    await tablero.agregar({ empresa: 'Uno', cargo: 'Primera' });
    await tablero.agregar({ empresa: 'Dos', cargo: 'Segunda' });

    await expect(tablero.columna('postulado').locator('h3')).toHaveText(['Segunda', 'Primera']);
  });
});
