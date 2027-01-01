import { cerrarTramo, EnCurso, estaCompleta, revisarTramo, SIN_APUNTES } from './atencion';
import { aLocal, deLocal, MINUTO } from './tiempo';

const t = (hora: string) => deLocal(`2027-01-01T${hora}`)!;
const tramo = (desde: string, hasta: string) => ({ inicio: t(desde), fin: t(hasta) });

describe('cerrarTramo', () => {
  const legible = (r: { inicio: number; fin: number }) =>
    `${aLocal(r.inicio).slice(11)} a ${aLocal(r.fin).slice(11)}`;

  it('deja minutos completos', () => {
    expect(legible(cerrarTramo(t('10:05') + 40_000, t('10:20') + 59_000, []))).toBe(
      '10:05 a 10:20',
    );
  });

  it('dura al menos un minuto', () => {
    expect(legible(cerrarTramo(t('10:05') + 10_000, t('10:05') + 50_000, []))).toBe(
      '10:05 a 10:06',
    );
  });

  it('varias llamadas en el mismo minuto no se cruzan', () => {
    const una = cerrarTramo(t('10:05') + 5_000, t('10:05') + 15_000, []);
    const dos = cerrarTramo(t('10:05') + 20_000, t('10:05') + 30_000, [una]);
    const tres = cerrarTramo(t('10:05') + 40_000, t('10:05') + 50_000, [una, dos]);
    expect([una, dos, tres].map(legible)).toEqual([
      '10:05 a 10:06',
      '10:06 a 10:07',
      '10:07 a 10:08',
    ]);
  });

  it('no la corre una atención anterior que ya había terminado', () => {
    expect(legible(cerrarTramo(t('10:05'), t('10:30'), [tramo('08:00', '09:00')]))).toBe(
      '10:05 a 10:30',
    );
  });
});

describe('revisarTramo', () => {
  const ahora = t('12:00');
  const otras = [tramo('08:00', '09:00')];
  const revisar = (desde: string, hasta: string, enCurso: EnCurso | null = null) =>
    revisarTramo(t(desde), t(hasta), ahora, otras, enCurso);

  it.each([
    ['07:00', '08:00'],
    ['09:00', '12:00'],
  ])('acepta de %s a %s, que solo toca a la otra', (desde, hasta) =>
    expect(revisar(desde, hasta)).toBeNull(),
  );

  it.each([
    ['10:00', '10:00', 'después de empezar'],
    ['10:00', '09:30', 'después de empezar'],
    ['11:00', '12:30', 'futuro'],
    ['08:59', '10:00', 'otra atención'],
    ['07:00', '10:00', 'otra atención'],
    ['08:15', '08:20', 'otra atención'],
  ])('rechaza de %s a %s', (desde, hasta, motivo) =>
    expect(revisar(desde, hasta)).toContain(motivo),
  );

  it('no deja pisar la atención en curso', () => {
    const enCurso = { ...SIN_APUNTES, inicio: t('11:00') };
    expect(revisar('10:00', '11:00', enCurso)).toBeNull();
    expect(revisar('10:00', '11:01', enCurso)).toContain('en curso');
  });

  it('admite 24 horas exactas y no más, como la API de pagos', () => {
    const fin = t('08:00');
    expect(revisarTramo(fin - 1440 * MINUTO, fin, ahora, [])).toBeNull();
    expect(revisarTramo(fin - 1441 * MINUTO, fin, ahora, [])).toContain('24 horas');
  });

  it('pide las dos horas', () => {
    expect(revisarTramo(null, t('10:00'), ahora, [])).toContain('Escribe');
  });
});

it('está completa con servicio, motivo y resultado; la nota es opcional', () => {
  const llena = { servicio: 'Pagos', motivo: 'Cola', nota: '', resultado: 'resuelta' } as const;
  expect(estaCompleta(llena)).toBe(true);
  expect(estaCompleta({ ...llena, motivo: '' })).toBe(false);
  expect(estaCompleta({ ...llena, resultado: null })).toBe(false);
});
