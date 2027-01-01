import { aLocal, cronometro, deLocal, diaLegible, duracion, inicioDelDia, MINUTO } from './tiempo';

describe('hora de Colombia', () => {
  it('no depende de la zona horaria del equipo', () => {
    expect(aLocal(Date.parse('2027-01-01T02:30:00Z'))).toBe('2026-12-31T21:30');
    expect(deLocal('2026-12-31T21:30')).toBe(Date.parse('2027-01-01T02:30:00Z'));
  });

  it.each(['', 'ayer', '2027-01-01', '2027-02-30T10:00', '2027-01-01T24:00', '2027-13-01T10:00'])(
    'rechaza %j',
    (texto) => expect(deLocal(texto)).toBeNull(),
  );

  it('el inicio del día es la medianoche de Colombia', () => {
    expect(inicioDelDia('2027-01-01')).toBe(Date.parse('2027-01-01T05:00:00Z'));
    expect(inicioDelDia('2027-02-29')).toBeNull();
  });
});

describe('textos', () => {
  it.each([
    [1, '1 min'],
    [60, '1 h'],
    [85, '1 h 25 min'],
    [1500, '25 h'],
  ])('%i minutos se leen "%s"', (minutos, esperado) =>
    expect(duracion(minutos * MINUTO)).toBe(esperado),
  );

  it.each([
    [0, '00:00:00'],
    [5_109_999, '01:25:09'],
    [100 * 3_600_000, '100:00:00'],
    [-5, '00:00:00'],
  ])('el cronómetro muestra %i ms como %s', (ms, esperado) =>
    expect(cronometro(ms)).toBe(esperado),
  );

  it('escribe el día sin puntos ni comas', () => {
    expect(diaLegible('2027-01-01')).toBe('vie 1 ene 2027');
  });
});
