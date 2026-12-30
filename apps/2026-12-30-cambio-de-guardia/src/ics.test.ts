import type { Guardia } from './guardias';
import { generarIcs, plegar } from './ics';
import { nombreArchivo } from './textos';

const guardia = (fecha: string, persona: string | null): Guardia => ({
  fecha, persona, tipo: 'HABIL', festivo: null, puntos: 1,
});
const GUARDIAS = [guardia('2027-01-04', 'Ana'), guardia('2027-01-05', null), guardia('2027-01-06', 'Luis')];
const generar = (persona = '', guardias = GUARDIAS) => generarIcs('Mesa, nivel 1', '08:00', guardias, persona, 0);
const uids = (ics: string) => ics.match(/UID:.+/g);

describe('generarIcs', () => {
  it('crea un evento de 24 horas en UTC por cada guardia cubierta', () => {
    const ics = generar();
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('DTSTART:20270104T130000Z\r\nDTEND:20270105T130000Z');
    expect(ics).toContain('SUMMARY:Guardia de Mesa\\, nivel 1: Ana');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('puede traer solo las de una persona', () => {
    const ics = generar('Luis');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics).not.toContain('Ana');
  });

  it('conserva el identificador del día aunque cambie la persona', () =>
    expect(uids(generar('', [guardia('2027-01-04', 'Luis')]))).toEqual([uids(generar())![0]]));

  it('pliega a 75 octetos sin partir caracteres', () => {
    const linea = 'SUMMARY:' + 'ñ😀'.repeat(40);
    const partes = plegar(linea).split('\r\n');
    expect(partes.every((p) => new TextEncoder().encode(p).length <= 75)).toBe(true);
    expect(partes.map((p, i) => (i === 0 ? p : p.slice(1))).join('')).toBe(linea);
  });

  it('nombra el archivo sin espacios ni signos raros', () =>
    expect(nombreArchivo('José / QA', '2027-01-01', '2027-01-31')).toMatch(/^guardias-josé-qa-1-[\p{L}\d.-]+\.ics$/u));
});
