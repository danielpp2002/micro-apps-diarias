import type { Request } from '@playwright/test';
import { SEMANA_DE_REYES } from '../datos/equipo';
import { expect, test } from './base';

interface PersonaEnviada {
  nombre: string;
  saldoPrevio: number;
  ultimaGuardia: string;
}

const numero = (texto: string) => Number(texto.replace('−', '-').replace(',', '.'));

test('el plan siguiente empieza con los saldos y el descanso que dejaron los cambios', async ({ cambio, pago }) => {
  await cambio.abrir();
  await cambio.planificar(SEMANA_DE_REYES);
  await cambio.intercambiar('domingo 10 de ene');
  const primera = await cambio.calendario(SEMANA_DE_REYES);
  const saldos = await cambio.saldos();
  const primerIcs = await cambio.exportar();

  await cambio.prepararSiguiente();
  const [peticion]: [Request, void] = await Promise.all([
    cambio.page.waitForRequest('**/apps/turnos/api/planes'),
    cambio.enviarPlan(),
  ]);
  const enviado = peticion.postDataJSON() as { inicio: string; fin: string; personas: PersonaEnviada[] };

  await test.step('la API recibe lo que se veía en pantalla', () => {
    expect(enviado.inicio).toBe('2027-01-15');
    for (const p of enviado.personas) {
      expect(p.saldoPrevio, `saldo de ${p.nombre}`).toBeCloseTo(numero(saldos[p.nombre]!), 2);
      const ultima = Object.keys(primera).filter((f) => primera[f] === p.nombre).at(-1);
      expect(p.ultimaGuardia, `última guardia de ${p.nombre}`).toBe(ultima);
    }
  });

  await test.step('nadie hace dos guardias seguidas entre un plan y otro', async () => {
    const segunda = await cambio.calendario(enviado);
    expect(segunda['2027-01-15']).not.toBe(primera['2027-01-14']);
  });

  await test.step('nómina puede pagar los dos planes, cada uno con su archivo', async () => {
    await pago.cargarCalendario(primerIcs);
    await pago.cargarCalendario(await cambio.exportar());
    const guardias = Object.values(await pago.calcular()).reduce((n, p) => n + p.guardias, 0);
    expect(guardias).toBe(Object.keys(await cambio.calendario(enviado)).length);
  });
});
