import { inicioDeGuardia, sumarDias } from './fechas';
import type { Guardia } from './guardias';

const escapar = (texto: string) =>
  texto.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

const enUtc = (instante: number) => new Date(instante).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** RFC 5545: máximo 75 octetos por línea; las siguientes empiezan con un espacio. */
export function plegar(linea: string): string {
  const codificador = new TextEncoder();
  const partes: string[] = [];
  let actual = '';
  let octetos = 0;
  for (const caracter of linea) {
    const n = codificador.encode(caracter).length;
    if (octetos + n > 75) {
      partes.push(actual);
      actual = ' ';
      octetos = 1;
    }
    actual += caracter;
    octetos += n;
  }
  return [...partes, actual].join('\r\n');
}

/** @param persona vacío para todo el equipo */
export function generarIcs(equipo: string, horaCambio: string, guardias: Guardia[], persona: string, ahora: number): string {
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//micro-apps-diarias//cambio-de-guardia//ES'];
  for (const g of guardias) {
    if (g.persona === null || (persona && g.persona !== persona)) continue;
    lineas.push(
      'BEGIN:VEVENT',
      // Depende del equipo y el día, no de la persona: al importar de nuevo se actualiza el evento.
      `UID:${g.fecha}-${encodeURIComponent(equipo)}@cambio-de-guardia`,
      `DTSTAMP:${enUtc(ahora)}`,
      `DTSTART:${enUtc(inicioDeGuardia(g.fecha, horaCambio))}`,
      `DTEND:${enUtc(inicioDeGuardia(sumarDias(g.fecha, 1), horaCambio))}`,
      `SUMMARY:${escapar(`Guardia de ${equipo}: ${g.persona}`)}`,
      'TRANSP:TRANSPARENT',
      'END:VEVENT',
    );
  }
  lineas.push('END:VCALENDAR');
  return lineas.map(plegar).join('\r\n') + '\r\n';
}
