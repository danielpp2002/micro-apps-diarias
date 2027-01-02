import { readFileSync } from 'node:fs';
import { disponibilidadDe, TOTAL_DE_LA_SEMANA, type Calendario } from '../datos/cuentas';
import { SEMANA_DE_REYES } from '../datos/equipo';
import { BitacoraPagina } from '../paginas/bitacora.pagina';
import { expect, test } from './base';

const DOMINGO = '2027-01-10';
const SALARIO = 4_200_000; // Entre 210 horas al mes, la hora vale $20.000.

test('de planear la semana a pagarla: cuatro apps, tres personas', async ({ cambio, pago, browser }) => {
  let calendario: Calendario = {};
  let deGuardia = '';
  let ics = '';
  let horas = '';

  await test.step('la coordinación planea la semana', async () => {
    await cambio.abrir();
    await cambio.planificar(SEMANA_DE_REYES);
    calendario = await cambio.calendario(SEMANA_DE_REYES);
  });

  await test.step('quien tenía el domingo no puede y lo intercambia', async () => {
    const antes = calendario;
    await cambio.intercambiar('domingo 10 de ene');
    calendario = await cambio.calendario(SEMANA_DE_REYES);
    deGuardia = calendario[DOMINGO]!;

    expect(deGuardia).not.toBe(antes[DOMINGO]);
    const cambiadas = Object.keys(antes).filter((f) => antes[f] !== calendario[f]);
    expect(cambiadas, 'un intercambio mueve exactamente dos guardias').toHaveLength(2);
    await expect(cambio.mensaje).toHaveValue(new RegExp(`${deGuardia} toma la guardia del domingo 10 de enero`));
    ics = await cambio.exportar();
  });

  await test.step('la llaman dos veces durante la guardia', async () => {
    const celular = await BitacoraPagina.enCelular(browser, '2027-01-10T22:40');
    await celular.empezar();
    await celular.sonLas('2027-01-10T23:10');
    await celular.page.reload();
    await expect(celular.cronometro, 'el cronómetro sobrevive a cerrar la página').toContainText('30');
    await celular.sonLas('2027-01-10T23:30');
    await celular.terminar({ servicio: 'Pagos', motivo: 'Cola detenida', resultado: 'Quedó resuelta' });

    // Cruza las 6:00, cuando termina la noche. El lunes es festivo.
    await celular.sonLas('2027-01-11T05:30');
    await celular.empezar();
    await celular.sonLas('2027-01-11T06:30');
    await celular.terminar({ servicio: 'Correo', motivo: 'No salen facturas', resultado: 'Queda pendiente' });

    await celular.entregar(deGuardia);
    await expect(celular.nota).toHaveValue(/### Queda pendiente\s+- \[ \] .*Correo: No salen facturas/);
    horas = await celular.archivoParaNomina();
    await celular.cerrar();
  });

  await test.step('nómina paga lo que pasó de verdad', async () => {
    await pago.cargarCalendario(ics);
    await pago.cargarBitacoras(horas);
    await expect(pago.importadas).toHaveText('Atenciones agregadas: 2.');
    await pago.ponerSalario(deGuardia, SALARIO);
    const pagos = await pago.calcular();

    // 50 minutos del domingo y 30 del lunes festivo antes de las 6:00, a 1 + 0,75 + 0,90.
    expect(await pago.concepto('Hora extra nocturna en domingo o festivo')).toEqual({
      horas: '1,33', factor: '2,65', valor: 70_667,
    });
    // 30 minutos después de las 6:00, a 1 + 0,25 + 0,90.
    expect(await pago.concepto('Hora extra diurna en domingo o festivo')).toEqual({
      horas: '0,5', factor: '2,15', valor: 21_500,
    });

    // La hora y 50 que atendió se paga como extra, así que no se paga también como disponible.
    const esperado = disponibilidadDe(calendario);
    esperado[deGuardia]! -= 9_167;
    expect(Object.fromEntries(Object.entries(pagos).map(([p, v]) => [p, v.disponibilidad]))).toEqual(esperado);
    expect(pagos[deGuardia]!.extras).toBe(92_167);
    expect(await pago.totalDelEquipo()).toBe(TOTAL_DE_LA_SEMANA - 9_167 + 92_167);
  });

  await test.step('el CSV suma lo mismo que la pantalla', async () => {
    const filas = readFileSync(await pago.exportarCsv(), 'utf8').trim().split(/\r?\n/).slice(1);
    const suma = filas.reduce((total, fila) => total + Number(fila.split(';').at(-1)), 0);
    expect(suma).toBe(await pago.totalDelEquipo());
  });
});
