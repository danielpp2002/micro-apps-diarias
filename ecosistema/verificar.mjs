// Comprueba, a través de la puerta, que las apps encendidas funcionen en conjunto.

import { readFileSync } from 'node:fs';

/** @returns {Promise<boolean>} true si todo pasó */
export async function verificar(url, apps) {
  let fallos = 0;
  const hay = (...ids) => ids.every((id) => apps.some((a) => a.id === id));
  const revisar = async (nombre, prueba) => {
    try {
      await prueba();
      console.log(`  ✓ ${nombre}`);
    } catch (e) {
      fallos++;
      console.error(`  ✗ ${nombre}: ${e.message}`);
    }
  };
  const pedir = async (ruta, cuerpo) => {
    const r = await fetch(url + ruta, cuerpo && {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
    const texto = await r.text();
    exigir(r.ok, `${ruta} respondió ${r.status}: ${texto.slice(0, 200)}`);
    return r.headers.get('content-type')?.includes('json') ? JSON.parse(texto) : texto;
  };

  console.log('Verificando:');
  await revisar('El centro abre con sus recursos', async () => recursos(await pedir('/'), '/', pedir));
  for (const app of apps.filter((a) => a.tipo === 'web' || a.tipo === 'api')) {
    await revisar(`${app.nombre} abre desde la puerta`, async () => {
      const ruta = `/apps/${app.id}/`;
      const html = await pedir(ruta);
      exigir(html.includes('/ecosistema/barra.js'), 'la página no trae la barra');
      // Una ruta absoluta funciona con la app sola, pero no detrás de la puerta.
      exigir(!/fetch\(\s*['"`]\/(?!apps\/|ecosistema\/)/.test(html), 'la página llama a una ruta absoluta');
      if (app.tipo === 'web') await recursos(html, ruta, pedir);
    });
  }
  await revisar('El estado coincide con lo encendido', async () => {
    const estado = await pedir('/ecosistema/estado');
    const caidas = estado.filter((e) => !e.disponible && hay(e.id)).map((e) => e.id);
    exigir(caidas.length === 0, `no disponibles: ${caidas.join(', ')}`);
  });
  if (hay('validador', 'pico-placa')) {
    await revisar('Carro: Validador CO y pico y placa aceptan la misma placa', async () => {
      const v = await pedir('/apps/validador/api/validar/placa/ABC123');
      exigir(v.valido === true, 'el validador rechazó ABC123');
      const [ciudad] = await pedir('/apps/pico-placa/api/ciudades');
      const r = await pedir(`/apps/pico-placa/api/pico-placa?ciudad=${ciudad.id}&placa=ABC123`);
      exigir(typeof r.puedeCircular === 'boolean' && r.mensaje, 'respuesta sin decisión');
    });
  }
  if (hay('prestaciones', 'indemnizacion')) {
    await revisar('Cierre de contrato: prestaciones e indemnización aceptan los mismos datos', async () => {
      const contrato = { fechaIngreso: '2025-02-01', salarioMensual: 3_000_000 };
      const p = await pedir('/apps/prestaciones/api/liquidaciones', { ...contrato, fechaCorte: '2026-06-30' });
      const i = await pedir('/apps/indemnizacion/api/indemnizaciones', {
        ...contrato, fechaTerminacion: '2026-06-30', tipoContrato: 'Indefinido',
      });
      exigir(p.conceptos.length > 0 && p.conceptos.every((c) => c.concepto && c.valor >= 0), 'prestaciones sin conceptos');
      exigir(i.valor > 0, 'indemnización sin valor');
    });
  }
  if (hay('turnos', 'guardias')) {
    await revisar('Cambio de guardia: la API de turnos responde con lo que el tablero necesita', async () => {
      const plan = await pedir('/apps/turnos/api/planes', {
        equipo: 'Soporte', inicio: '2027-01-01', fin: '2027-01-04', horaCambio: '08:00', descansoDias: 1,
        personas: ['Ana', 'Luis'].map((nombre) => ({ nombre, ausencias: [], saldoPrevio: 0, ultimaGuardia: null })),
      });
      exigir(plan.guardias.length === 4, 'el plan no trae un día por guardia');
      const campos = ['fecha', 'tipo', 'festivo', 'puntos', 'persona'];
      exigir(plan.guardias.every((g) => campos.every((c) => c in g)), `a las guardias les falta alguno de: ${campos.join(', ')}`);
    });
  }
  if (hay('turnos', 'pago-guardias')) {
    await revisar('Pago de guardias: liquida el calendario que exporta la API de turnos', async () => {
      const calendario = await pedir('/apps/turnos/api/planes/ical', {
        equipo: 'Soporte', inicio: '2027-01-01', fin: '2027-01-04', horaCambio: '08:00', descansoDias: 1,
        personas: ['Ana', 'Luis'].map((nombre) => ({ nombre, ausencias: [], saldoPrevio: 0, ultimaGuardia: null })),
      });
      const pago = await pedir('/apps/pago-guardias/api/pagos', {
        calendario, tarifas: { habil: 1000, sabado: 1000, domingoFestivo: 1000 },
      });
      exigir(pago.eventosIgnorados.length === 0, `eventos sin leer: ${JSON.stringify(pago.eventosIgnorados)}`);
      // Cuatro guardias de 24 horas menos las 9 de la jornada del lunes 4.
      exigir(pago.total === 87_000, `se esperaban 87.000 y respondió ${pago.total}`);
    });
  }
  if (hay('bitacora', 'pago-guardias')) {
    await revisar('Pago de guardias: cobra las atenciones que entrega la bitácora', async () => {
      // Los tests de la bitácora comprueban que su descarga sea igual a este archivo.
      const contrato = new URL('../apps/2027-01-01-bitacora-guardia/contrato/atenciones.json', import.meta.url);
      const { atenciones } = JSON.parse(readFileSync(contrato, 'utf8'));
      const calendario = ['BEGIN:VCALENDAR', 'BEGIN:VEVENT', 'SUMMARY:Guardia: Ana', 'DTSTART:20270101T130000Z',
        'DTEND:20270102T130000Z', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
      const pago = await pedir('/apps/pago-guardias/api/pagos', {
        calendario, atenciones, tarifas: { habil: 0, sabado: 0, domingoFestivo: 0 },
        personas: [{ nombre: 'Ana', salarioMensual: 2_100_000 }],
      });
      // 1,5 horas nocturnas de un festivo: 10.000 la hora, más 75 % de extra nocturna y 90 % de festivo.
      exigir(pago.total === 39_750, `se esperaban 39.750 y respondió ${pago.total}`);
    });
  }
  console.log(fallos === 0 ? 'Todo funciona en conjunto.' : `${fallos} comprobaciones fallaron.`);
  return fallos === 0;
}

/** Pide los scripts y estilos propios de la página: si la base quedó mal, aquí responden 404. */
async function recursos(html, ruta, pedir) {
  const base = /<base href="([^"]+)"/.exec(html)?.[1] ?? ruta;
  const enlaces = [...html.matchAll(/(?:src|href)="([^"#]+\.(?:js|css))"/g)].map((m) => new URL(m[1], `http://x${base}`).pathname);
  const propios = enlaces.filter((e) => !e.startsWith('/ecosistema/'));
  exigir(propios.some((e) => e.endsWith('.js')), 'la página no carga ningún script');
  for (const e of propios) {
    exigir(e.startsWith(ruta), `${e} está fuera de ${ruta}`);
    await pedir(e);
  }
}

function exigir(condicion, mensaje) {
  if (!condicion) throw new Error(mensaje);
}
