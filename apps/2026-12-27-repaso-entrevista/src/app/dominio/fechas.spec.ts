import { diasEntre, esFecha, fechaEnTexto, fechaLocal, sumarDias } from './fechas';

describe('fechas', () => {
  it.each(['2026-12-27', '2028-02-29'])('acepta %s', (f) => expect(esFecha(f)).toBe(true));

  it.each(['', '2026-02-30', '2027-02-29', '2026-13-01', '27/12/2026', null, 20261227])(
    'rechaza %s',
    (f) => expect(esFecha(f)).toBe(false),
  );

  it('suma y resta días cruzando mes, año y bisiesto', () => {
    expect(sumarDias('2026-12-30', 3)).toBe('2027-01-02');
    expect(sumarDias('2028-02-28', 1)).toBe('2028-02-29');
    expect(sumarDias('2027-01-01', -1)).toBe('2026-12-31');
    expect(diasEntre('2026-12-27', '2027-01-03')).toBe(7);
    expect(diasEntre('2026-12-27', '2026-12-26')).toBe(-1);
  });

  it('usa el día local aunque en UTC ya sea mañana', () => {
    expect(fechaLocal(new Date(2026, 11, 27, 23, 59))).toBe('2026-12-27');
    expect(fechaLocal(new Date(2026, 0, 5, 0, 0))).toBe('2026-01-05');
  });

  it('escribe la fecha como la diría una persona', () => {
    expect(fechaEnTexto('2026-12-27', '2026-12-27')).toBe('hoy');
    expect(fechaEnTexto('2026-12-28', '2026-12-27')).toBe('mañana');
    expect(fechaEnTexto('2026-12-30', '2026-12-27')).toMatch(/^el miércoles.*30 de diciembre$/);
  });
});
