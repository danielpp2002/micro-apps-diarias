import {
  ZONAS,
  desfaseMinutos,
  formatoDesfase,
  formatoFecha,
  formatoHora,
  horaLocal,
  instanteDesdeLocal,
  sumarDias,
} from './zonas';

const utc = (texto: string) => Date.parse(texto);

describe('desfaseMinutos', () => {
  it.each([
    ['America/Bogota', '2027-01-15T12:00:00Z', -300],
    ['America/Bogota', '2027-07-15T12:00:00Z', -300],
    ['America/New_York', '2027-01-15T12:00:00Z', -300],
    ['America/New_York', '2027-07-15T12:00:00Z', -240],
    ['Europe/Madrid', '2027-01-15T12:00:00Z', 60],
    ['Europe/Madrid', '2027-07-15T12:00:00Z', 120],
    ['Asia/Kolkata', '2027-01-15T12:00:00Z', 330],
    ['Australia/Sydney', '2027-01-15T12:00:00Z', 660],
  ])('%s en %s es %i', (zona, instante, esperado) => {
    expect(desfaseMinutos(utc(instante), zona)).toBe(esperado);
  });

  it('cambia justo en el instante del cambio de hora', () => {
    const cambio = utc('2027-03-14T07:00:00Z');
    expect(desfaseMinutos(cambio - 1, 'America/New_York')).toBe(-300);
    expect(desfaseMinutos(cambio, 'America/New_York')).toBe(-240);
  });

  it('el navegador conoce todas las ciudades de la lista', () => {
    for (const { zona } of ZONAS) expect(desfaseMinutos(0, zona)).not.toBeNaN();
  });
});

describe('horaLocal', () => {
  it('cambia de fecha y de día de la semana al cruzar la medianoche', () => {
    expect(horaLocal(utc('2027-01-15T18:00:00Z'), 'Asia/Tokyo')).toEqual({
      fecha: '2027-01-16',
      minutos: 180,
      diaSemana: 6,
    });
  });
});

describe('instanteDesdeLocal', () => {
  it('es el inverso de horaLocal en todas las zonas', () => {
    for (const { zona } of ZONAS) {
      const instante = instanteDesdeLocal('2027-06-10', 570, zona);
      expect(horaLocal(instante, zona)).toMatchObject({ fecha: '2027-06-10', minutos: 570 });
    }
  });

  it('corre hacia adelante una hora que no existe', () => {
    // El 14 de marzo de 2027 Nueva York salta de 2:00 a 3:00.
    const instante = instanteDesdeLocal('2027-03-14', 150, 'America/New_York');
    expect(horaLocal(instante, 'America/New_York').minutos).toBe(210);
  });

  it('toma la primera de una hora repetida', () => {
    // El 7 de noviembre de 2027 la 1:30 ocurre dos veces en Nueva York.
    expect(instanteDesdeLocal('2027-11-07', 90, 'America/New_York')).toBe(utc('2027-11-07T05:30:00Z'));
  });

  it('acierta después del cambio el mismo día', () => {
    expect(instanteDesdeLocal('2027-03-14', 720, 'America/New_York')).toBe(utc('2027-03-14T16:00:00Z'));
    expect(instanteDesdeLocal('2027-11-07', 720, 'America/New_York')).toBe(utc('2027-11-07T17:00:00Z'));
  });
});

describe('formatos', () => {
  it('muestra horas, desfases y fechas', () => {
    expect(formatoHora(485)).toBe('08:05');
    expect(formatoDesfase(-300)).toBe('UTC−5');
    expect(formatoDesfase(330)).toBe('UTC+5:30');
    expect(formatoFecha('2027-01-04')).toBe('lun 4 ene');
  });

  it('suma días cruzando el año', () => {
    expect(sumarDias('2026-12-28', 7)).toBe('2027-01-04');
  });
});
