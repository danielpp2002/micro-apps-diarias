import { diaDeLaSemana, diasEntre, esFecha, fechaLarga, guardiaEnCurso, inicioDeGuardia, sumarDias } from './fechas';

describe('fechas', () => {
  it.each([
    ['2027-01-31', true],
    ['2028-02-29', true],
    ['2027-02-29', false],
    ['2027-1-5', false],
    ['', false],
    [null, false],
  ])('esFecha(%s) es %s', (valor, esperado) => expect(esFecha(valor)).toBe(esperado));

  it('suma y resta días al cambiar de año', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(diasEntre('2026-12-31', '2027-01-02')).toBe(2);
    expect(diasEntre('2027-01-02', '2026-12-31')).toBe(-2);
  });

  it('numera la semana desde el lunes', () => {
    expect(diaDeLaSemana('2027-01-04')).toBe(1);
    expect(diaDeLaSemana('2027-01-03')).toBe(7);
  });

  it('escribe la fecha en español', () => expect(fechaLarga('2027-01-03')).toBe('domingo 3 de enero'));

  it('la guardia empieza a la hora de cambio de Colombia', () =>
    expect(new Date(inicioDeGuardia('2027-01-03', '08:00:00')).toISOString()).toBe('2027-01-03T13:00:00.000Z'));

  it.each([
    ['2027-01-03T07:59:59-05:00', '2027-01-02'],
    ['2027-01-03T08:00:00-05:00', '2027-01-03'],
    ['2027-01-04T07:00:00-05:00', '2027-01-03'],
  ])('a las %s está en curso la del %s', (ahora, esperada) =>
    expect(guardiaEnCurso(Date.parse(ahora), '08:00')).toBe(esperada));
});
