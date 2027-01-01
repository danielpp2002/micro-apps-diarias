import { Atencion, SIN_APUNTES } from './atencion';
import { enPeriodo, nochesDe, notaDeEntrega, resumir } from './resumen';
import { deLocal, HORA } from './tiempo';

let n = 0;
function atencion(desde: string, hasta: string, datos: Partial<Atencion> = {}): Atencion {
  const fecha = (x: string) => deLocal(`2027-01-${x.replace(' ', 'T')}`)!;
  return { ...SIN_APUNTES, id: String(n++), inicio: fecha(desde), fin: fecha(hasta), ...datos };
}

describe('enPeriodo', () => {
  const periodo = { desde: '2027-01-05', hasta: '2027-01-06' };
  it.each([
    ['04 23:00', '05 00:00', false],
    ['04 23:00', '05 00:01', true],
    ['05 10:00', '05 11:00', true],
    ['06 23:59', '07 02:00', true],
    ['07 00:00', '07 01:00', false],
  ])('de %s a %s: %s', (desde, hasta, entra) =>
    expect(enPeriodo([atencion(desde, hasta)], periodo)).toHaveLength(entra ? 1 : 0),
  );

  it('ordena de la más antigua a la más reciente, sin tocar la lista original', () => {
    const lista = [atencion('06 10:00', '06 11:00'), atencion('05 10:00', '05 11:00')];
    expect(enPeriodo(lista, periodo)).toEqual([lista[1], lista[0]]);
    expect(lista[0].inicio).toBeGreaterThan(lista[1].inicio);
  });

  it('con una fecha incompleta no devuelve nada', () => {
    expect(
      enPeriodo([atencion('05 10:00', '05 11:00')], { desde: '', hasta: '2027-01-06' }),
    ).toEqual([]);
  });
});

describe('nochesDe', () => {
  it.each([
    ['05 21:00', '05 22:00', []],
    ['05 21:00', '05 22:01', ['2027-01-05']],
    ['06 02:00', '06 03:00', ['2027-01-05']],
    ['06 05:59', '06 07:00', ['2027-01-05']],
    ['06 06:00', '06 07:00', []],
    ['05 23:00', '06 22:30', ['2027-01-05', '2027-01-06']],
  ])('de %s a %s: %j', (desde, hasta, noches) =>
    expect(nochesDe(atencion(desde, hasta))).toEqual(noches),
  );
});

describe('resumir', () => {
  it('dos llamadas en la misma noche cuentan como una noche', () => {
    const r = resumir([atencion('05 23:00', '05 23:30'), atencion('06 04:00', '06 04:30')]);
    expect(r).toMatchObject({ atenciones: 2, tiempo: HORA, noches: 1 });
  });

  it('une el mismo servicio escrito distinto y pone primero al que quita sueño', () => {
    const r = resumir([
      atencion('05 10:00', '05 14:00', { servicio: 'Correo' }),
      atencion('06 02:00', '06 02:10', { servicio: 'Facturación', resultado: 'falsa-alarma' }),
      atencion('07 10:00', '07 10:10', { servicio: 'facturacion' }),
      atencion('07 12:00', '07 12:10'),
    ]);
    expect(r.servicios.map((s) => [s.servicio, s.atenciones, s.noches, s.falsasAlarmas])).toEqual([
      ['Facturación', 2, 1, 1],
      ['Correo', 1, 0, 0],
      ['Sin servicio', 1, 0, 0],
    ]);
  });
});

describe('notaDeEntrega', () => {
  const periodo = { desde: '2027-01-05', hasta: '2027-01-06' };

  it('empieza por lo pendiente y señala las alertas ruidosas', () => {
    const nota = notaDeEntrega('Ana', periodo, [
      atencion('05 23:00', '06 00:30', {
        servicio: 'Pagos',
        motivo: 'Cola detenida',
        nota: 'Se reinició.\nFalta la causa.',
        resultado: 'pendiente',
      }),
      atencion('06 02:00', '06 02:05', {
        servicio: 'Correo',
        motivo: 'Disco al 80 %',
        resultado: 'falsa-alarma',
      }),
    ]);
    expect(nota).toBe(`## Entrega de guardia: Ana

mar 5 ene 2027 a mié 6 ene 2027
2 atenciones · 1 h 35 min · 1 noche interrumpida

### Queda pendiente

- [ ] mar 5 ene 2027, 23:00, 1 h 30 min. Pagos: Cola detenida. Se reinició. Falta la causa.

### Lo demás

- mié 6 ene 2027, 02:00, 5 min. Correo: Disco al 80 % (falsa alarma)

### Alertas por ajustar

- Correo: 1 falsa alarma de 1 atención`);
  });

  it('sin atenciones lo dice', () => {
    expect(notaDeEntrega('', periodo, [])).toMatch(/^## Entrega de guardia\n[^]*Sin atenciones\.$/);
  });
});
