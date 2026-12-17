import { expect, test } from './fixtures';

test.describe('Validaciones del formulario', () => {
  test('no deja agregar sin empresa ni cargo', async ({ tablero }) => {
    await tablero.abrir();
    await tablero.formulario.getByRole('button', { name: 'Agregar' }).click();

    await expect(tablero.formulario.getByText('La empresa es obligatoria.')).toBeVisible();
    await expect(tablero.formulario.getByText('El cargo es obligatorio.')).toBeVisible();
    await expect(tablero.resumen('total')).toHaveText('0');
    expect(await tablero.guardadas()).toEqual([]);
  });

  const casosInvalidos = [
    { campo: 'salario', datos: { salario: '-1' }, error: 'El salario no puede ser negativo.' },
    { campo: 'enlace', datos: { enlace: 'empleos.example.com' }, error: 'Debe empezar por http:// o https://' },
    { campo: 'enlace con espacios', datos: { enlace: 'https://mal enlace' }, error: 'Debe empezar por http:// o https://' },
  ];

  for (const caso of casosInvalidos) {
    test(`rechaza ${caso.campo} inválido`, async ({ tablero }) => {
      await tablero.abrir();
      await tablero.agregar({ empresa: 'Acme', cargo: 'Dev', ...caso.datos });

      await expect(tablero.formulario.getByText(caso.error)).toBeVisible();
      await expect(tablero.resumen('total')).toHaveText('0');
    });
  }

  test('al corregir el error se puede agregar', async ({ tablero }) => {
    await tablero.abrir();
    await tablero.agregar({ empresa: 'Acme', cargo: 'Dev', enlace: 'ftp://acme' });
    await expect(tablero.formulario.getByText('Debe empezar por http:// o https://')).toBeVisible();

    await tablero.agregar({ enlace: 'https://acme.example.com' });

    await expect(tablero.formulario.getByText('Debe empezar por http:// o https://')).toBeHidden();
    await expect(tablero.resumen('total')).toHaveText('1');
  });

  test('la fecha de postulación no permite días futuros', async ({ tablero }) => {
    await tablero.abrir();
    await expect(tablero.campo('Fecha de postulación')).toHaveAttribute('max', '2026-12-17');
  });
});
