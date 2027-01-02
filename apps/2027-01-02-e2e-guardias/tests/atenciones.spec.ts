import { readFileSync } from 'node:fs';
import { type PlanPedido, unPlan } from '../datos/equipo';
import { BitacoraPagina } from '../paginas/bitacora.pagina';
import type { CambioPagina } from '../paginas/cambio.pagina';
import { expect, test } from './base';

const SALARIO = 4_200_000; // $20.000 la hora

const calendarioDe = async (cambio: CambioPagina, plan: PlanPedido) => {
  await cambio.abrir();
  await cambio.planificar(plan);
  return cambio.exportar();
};

test.describe('Las horas de la bitácora en nómina', () => {
  test('se pagan en hora de Colombia aunque el celular esté en Madrid', async ({ cambio, pago, browser }) => {
    const celular = await BitacoraPagina.enCelular(browser, '2027-01-12T20:00', 'Europe/Madrid');
    await celular.empezar();
    await celular.sonLas('2027-01-12T21:00');
    await celular.terminar({ servicio: 'Pagos', motivo: 'Caído', resultado: 'Quedó resuelta' });
    await celular.entregar('Ana');
    const archivo = await celular.archivoParaNomina();

    await pago.cargarCalendario(await calendarioDe(cambio, unPlan({ personas: [{ nombre: 'Ana' }], descansoDias: 0 })));
    await pago.cargarBitacoras(archivo);
    await pago.ponerSalario('Ana', SALARIO);
    await pago.calcular();
    // En Madrid eran las 2:00 del miércoles: con esa hora también sería nocturna, pero el archivo dice el martes.
    expect(JSON.parse(readFileSync(archivo, 'utf8'))).toEqual({
      atenciones: [{ persona: 'Ana', inicio: '2027-01-12T20:00', fin: '2027-01-12T21:00' }],
    });
    expect(await pago.concepto('Hora extra nocturna')).toEqual({ horas: '1', factor: '1,75', valor: 35_000 });
  });

  test('cada persona entrega su archivo y subirlos otra vez no paga doble', async ({ cambio, pago, browser }) => {
    const archivos: string[] = [];
    for (const [persona, dia] of [['Ana', '12'], ['Luis', '13']]) {
      const celular = await BitacoraPagina.enCelular(browser, '2027-01-14T12:00');
      await celular.agregarAMano({ inicio: `2027-01-${dia}T18:00`, fin: `2027-01-${dia}T19:00` });
      await celular.entregar(persona!);
      archivos.push(await celular.archivoParaNomina());
      await celular.cerrar();
    }
    await pago.cargarCalendario(await calendarioDe(cambio, unPlan({ personas: [{ nombre: 'Ana' }, { nombre: 'Luis' }] })));
    await pago.ponerSalario('Ana', SALARIO);
    await pago.ponerSalario('Luis', SALARIO);
    await pago.cargarBitacoras(...archivos);
    await expect(pago.importadas).toHaveText('Atenciones agregadas: 2.');
    const unaVez = await pago.calcular();
    expect([unaVez['Ana']!.extras, unaVez['Luis']!.extras]).toEqual([25_000, 25_000]);

    await pago.cargarBitacoras(...archivos);
    await expect(pago.importadas).toHaveText('Atenciones agregadas: 0. Ya estaban: 2.');
    expect(await pago.calcular()).toEqual(unaVez);
  });

  test('una atención que cruza el fin de mes se paga una sola vez, entre los dos cortes', async ({ cambio, pago, browser }) => {
    const plan = unPlan({ inicio: '2027-01-29', fin: '2027-02-02', personas: [{ nombre: 'Ana' }], descansoDias: 0 });
    const celular = await BitacoraPagina.enCelular(browser, '2027-02-03T09:00');
    await celular.agregarAMano({ inicio: '2027-01-31T23:00', fin: '2027-02-01T01:30' });
    await celular.entregar('Ana');
    const archivo = await celular.archivoParaNomina();

    await pago.cargarCalendario(await calendarioDe(cambio, plan));
    await pago.cargarBitacoras(archivo);
    await pago.ponerSalario('Ana', SALARIO);
    const completo = (await pago.calcular())['Ana']!;

    await pago.ponerPeriodo('2027-01-01', '2027-01-31');
    const enero = (await pago.calcular())['Ana']!;
    await pago.ponerPeriodo('2027-02-01', '2027-02-28');
    const febrero = (await pago.calcular())['Ana']!;

    // Una hora del domingo a 2,65 y hora y media del lunes hábil a 1,75.
    expect([enero.extras, febrero.extras]).toEqual([53_000, 52_500]);
    expect(enero.total + febrero.total).toBe(completo.total);
  });

  test('una atención corregida no se suma a la versión anterior', async ({ cambio, pago, browser }) => {
    const celular = await BitacoraPagina.enCelular(browser, '2027-01-14T12:00');
    await celular.agregarAMano({ inicio: '2027-01-12T18:00', fin: '2027-01-12T20:00', servicio: 'Pagos', motivo: 'Caído' });
    await celular.entregar('Ana');
    const equivocado = await celular.archivoParaNomina();
    await celular.corregirFin('Pagos', '2027-01-12T19:00');
    await celular.entregar('Ana');
    const corregido = await celular.archivoParaNomina();

    await pago.cargarCalendario(await calendarioDe(cambio, unPlan({ personas: [{ nombre: 'Ana' }], descansoDias: 0 })));
    await pago.ponerSalario('Ana', SALARIO);
    await pago.cargarBitacoras(equivocado);
    await pago.cargarBitacoras(corregido);
    await pago.page.getByRole('button', { name: 'Calcular pago' }).click();

    await expect(pago.error).toHaveText('Se cruza con otra atención de Ana.');
    await expect(pago.page.getByRole('heading', { name: /^Total del equipo/ })).toBeHidden();
  });

  test('reconoce el nombre sin importar mayúsculas y avisa si no está en el plan', async ({ cambio, pago, browser }) => {
    const celular = await BitacoraPagina.enCelular(browser, '2027-01-14T12:00');
    await celular.agregarAMano({ inicio: '2027-01-12T18:00', fin: '2027-01-12T19:00' });
    await celular.entregar('luis  NÚÑEZ ');
    const conMayusculas = await celular.archivoParaNomina();
    await celular.entregar('Lucho');
    const conApodo = await celular.archivoParaNomina();

    await pago.cargarCalendario(await calendarioDe(cambio, unPlan()));
    await pago.cargarBitacoras(conMayusculas);
    await expect(pago.importadas).toHaveText('Atenciones agregadas: 1.');
    await pago.cargarBitacoras(conApodo);
    await expect(pago.importadas).toHaveText('No están en el calendario y no se agregaron: Lucho.');
  });

  test('lo que se escribió en la bitácora no sale del celular', async ({ browser }) => {
    const celular = await BitacoraPagina.enCelular(browser, '2027-01-14T12:00');
    await celular.agregarAMano({
      inicio: '2027-01-12T18:00', fin: '2027-01-12T19:00',
      servicio: 'Nómina', motivo: 'Clave vencida', nota: 'Servidor interno 10.0.0.8',
    });
    await celular.entregar('Ana');
    await expect(celular.nota).toHaveValue(/Servidor interno/);
    expect(readFileSync(await celular.archivoParaNomina(), 'utf8')).not.toMatch(/Nómina|Clave|Servidor/);
  });
});
