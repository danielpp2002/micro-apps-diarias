import type { Horario } from './reuniones';
import { MINUTO, formatoHora, nombreCiudad } from './zonas';

const escapar = (texto: string) =>
  texto.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

const fechaUtc = (instante: number) =>
  new Date(instante).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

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

/** Un evento por semana y en UTC: cada calendario lo muestra bien aunque alguien cambie de hora. */
export function generarIcs(titulo: string, semanas: Horario[], duracion: number, ahora: number): string {
  const lineas = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//micro-apps-diarias//reunion-justa//ES'];
  for (const { instante, asistencias } of semanas) {
    const horas = asistencias
      .map((a) => `${a.participante.nombre} (${nombreCiudad(a.participante.zona)}): ${formatoHora(a.local.minutos)}`)
      .join('\n');
    lineas.push(
      'BEGIN:VEVENT',
      `UID:${fechaUtc(instante)}-${duracion}@reunion-justa`,
      `DTSTAMP:${fechaUtc(ahora)}`,
      `DTSTART:${fechaUtc(instante)}`,
      `DTEND:${fechaUtc(instante + duracion * MINUTO)}`,
      `SUMMARY:${escapar(titulo)}`,
      `DESCRIPTION:${escapar(horas)}`,
      'END:VEVENT',
    );
  }
  lineas.push('END:VCALENDAR');
  return lineas.map(plegar).join('\r\n') + '\r\n';
}
