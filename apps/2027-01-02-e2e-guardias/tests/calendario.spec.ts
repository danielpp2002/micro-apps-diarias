import { disponibilidadDe, TOTAL_DE_LA_SEMANA } from '../datos/cuentas';
import { SEMANA_DE_REYES, unPlan } from '../datos/equipo';
import { expect, test } from './base';

test.describe('El calendario que recibe nómina', () => {
  test('vale lo mismo si lo exporta la API de turnos o el tablero de cambios', async ({ turnos, cambio, pago }) => {
    await turnos.planificar(SEMANA_DE_REYES);
    await pago.cargarCalendario(await turnos.exportar());
    const segunTurnos = await pago.calcular();

    await cambio.abrir();
    await cambio.planificar(SEMANA_DE_REYES);
    await pago.cargarCalendario(await cambio.exportar());

    expect(await pago.calcular()).toEqual(segunTurnos);
    expect(await pago.totalDelEquipo()).toBe(TOTAL_DE_LA_SEMANA);
  });

  test('un cambio mueve dinero entre dos personas, sin crear ni perder', async ({ cambio, pago }) => {
    await cambio.abrir();
    await cambio.planificar(SEMANA_DE_REYES);
    await cambio.intercambiar('domingo 10 de ene');
    const calendario = await cambio.calendario(SEMANA_DE_REYES);
    await pago.cargarCalendario(await cambio.exportar());

    const pagos = await pago.calcular();
    expect(Object.fromEntries(Object.entries(pagos).map(([p, v]) => [p, v.total]))).toEqual(disponibilidadDe(calendario));
    expect(await pago.totalDelEquipo()).toBe(TOTAL_DE_LA_SEMANA);
  });

  test('deshacer el cambio devuelve el pago original', async ({ cambio, pago }) => {
    await cambio.abrir();
    await cambio.planificar(SEMANA_DE_REYES);
    const original = await cambio.calendario(SEMANA_DE_REYES);
    await cambio.intercambiar('domingo 10 de ene');
    await cambio.deshacer();
    await pago.cargarCalendario(await cambio.exportar());

    const pagos = await pago.calcular();
    expect(Object.fromEntries(Object.entries(pagos).map(([p, v]) => [p, v.total]))).toEqual(disponibilidadDe(original));
  });

  for (const origen of ['turnos', 'cambio'] as const) {
    test(`los nombres difíciles llegan completos desde ${origen}`, async ({ turnos, cambio, pago }) => {
      // Dos puntos en el equipo, comas, tildes y un nombre que obliga a partir la línea del .ics.
      const plan = unPlan({
        equipo: 'Soporte: nivel 2, Bogotá',
        personas: [
          { nombre: 'Peña, Sofía' },
          { nombre: "Brian O'Neill \\ Ruiz" },
          { nombre: 'María de los Ángeles Ñáñez Gutiérrez de Piñeres 🛠️' },
        ],
      });
      if (origen === 'turnos') {
        await turnos.planificar(plan);
        await pago.cargarCalendario(await turnos.exportar());
      } else {
        await cambio.abrir();
        await cambio.planificar(plan);
        await pago.cargarCalendario(await cambio.exportar());
      }
      expect(Object.keys(await pago.calcular()).sort()).toEqual(plan.personas.map((p) => p.nombre).sort());
    });
  }

  test('cada día se puede pedir por lo que se ve y el lector de pantalla oye el resto', async ({ cambio }) => {
    await cambio.abrir();
    await cambio.planificar(SEMANA_DE_REYES);
    const calendario = await cambio.calendario(SEMANA_DE_REYES);
    const nombre = ['lunes 11 de ene', calendario['2027-01-11'], 'Reyes Magos', '3 puntos'].join(' , ');
    await expect(cambio.page.getByRole('button', { name: nombre, exact: true })).toBeVisible();
  });

  test('respeta la hora de cambio de turno', async ({ cambio, pago }) => {
    const plan = unPlan({ inicio: '2027-01-12', fin: '2027-01-13', horaCambio: '18:30', personas: [{ nombre: 'Ana' }, { nombre: 'Luis' }] });
    await cambio.abrir();
    await cambio.planificar(plan);
    await pago.cargarCalendario(await cambio.exportar());

    // De 18:30 a 18:30 del día siguiente, sin la jornada: 15 horas hábiles cada guardia.
    const pagos = await pago.calcular();
    expect([pagos['Ana']!.total, pagos['Luis']!.total]).toEqual([45_000, 45_000]);
  });
});
