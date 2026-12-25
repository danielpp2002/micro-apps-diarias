import { generarIcs, plegar } from './calendario';
import { planificarSemanas, type Participante } from './reuniones';

const equipo: Participante[] = [
  { id: 'a', nombre: 'Ana', zona: 'America/Bogota', inicio: 540, fin: 1020 },
  { id: 'b', nombre: 'Íñigo; QA', zona: 'Europe/Madrid', inicio: 540, fin: 1020 },
];
const { semanas } = planificarSemanas(equipo, '2027-01-18', 45, 3, 'fija', 540);
const ics = generarIcs('Demo, avance', semanas, 45, Date.parse('2027-01-10T12:00:00Z'));
const desplegado = ics.replace(/\r\n /g, '');

describe('generarIcs', () => {
  it('crea un evento por semana en UTC', () => {
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3);
    expect(ics).toContain('DTSTART:20270118T140000Z\r\nDTEND:20270118T144500Z');
    expect(ics).toContain('DTSTART:20270125T140000Z');
    expect(ics).toContain('DTSTAMP:20270110T120000Z');
  });

  it('usa un UID distinto por evento', () => {
    expect(new Set(ics.match(/UID:.*/g)).size).toBe(3);
  });

  it('escapa los textos e incluye la hora local de cada persona', () => {
    expect(desplegado).toContain('SUMMARY:Demo\\, avance');
    expect(desplegado).toContain('DESCRIPTION:Ana (Bogotá): 09:00\\nÍñigo\\; QA (Madrid): 15:00');
  });
});

describe('plegar', () => {
  it('parte por octetos sin romper tildes ni perder texto', () => {
    const linea = `SUMMARY:${'ñandú '.repeat(40)}`;
    const partes = plegar(linea).split('\r\n');
    for (const parte of partes) expect(new TextEncoder().encode(parte).length).toBeLessThanOrEqual(75);
    expect(partes.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(linea);
  });
});
