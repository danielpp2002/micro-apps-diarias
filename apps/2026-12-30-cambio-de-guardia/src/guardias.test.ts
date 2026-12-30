import { EJEMPLO } from './almacen';
import ejemplo from './ejemplo.json';
import { diasEntre } from './fechas';
import { aplicar, opciones, resumir, siguientePlan, type Guardia, type Persona, type Solicitud } from './guardias';

const ANTES_DE_TODO = '2026-12-01';

const persona = (nombre: string, parte: Partial<Persona> = {}): Persona => ({
  nombre,
  ausencias: [],
  saldoPrevio: 0,
  ultimaGuardia: null,
  ...parte,
});

/** Plan desde el lunes 4 de enero, una letra por día. El punto es un día sin cubrir. */
function plan(turnos: string, personas: Persona[], descansoDias = 1, puntos: number[] = []) {
  const guardias = [...turnos].map((letra, i): Guardia => ({
    fecha: `2027-01-${String(4 + i).padStart(2, '0')}`,
    tipo: 'HABIL',
    festivo: null,
    puntos: puntos[i] ?? 1,
    persona: letra === '.' ? null : letra,
  }));
  const solicitud: Solicitud = {
    equipo: 'Soporte',
    inicio: guardias[0]!.fecha,
    fin: guardias.at(-1)!.fecha,
    horaCambio: '08:00',
    descansoDias,
    personas,
  };
  return { solicitud, guardias };
}

const buscar = (lista: ReturnType<typeof opciones>, recibe: string, aCambioDe: string | null) =>
  lista.find((o) => o.cambio.recibe === recibe && o.cambio.aCambioDe === aCambioDe);

describe('resumir', () => {
  it('da los mismos saldos que la API para el plan original', () => {
    const resumen = resumir(EJEMPLO.solicitud, EJEMPLO.guardias);
    ejemplo.plan.resumen.forEach((api, i) => {
      const r = resumen[i]!;
      expect(r).toMatchObject({
        persona: api.persona,
        guardias: api.guardias,
        puntos: api.puntos,
        ultimaGuardia: api.ultimaGuardia,
      });
      expect(r.cuota).toBeCloseTo(api.cuota, 2);
      expect(r.saldo).toBeCloseTo(api.saldoFinal, 2);
    });
  });

  it('no reparte los puntos de los días sin cubrir', () => {
    const { solicitud, guardias } = plan('A.B', [persona('A'), persona('B')]);
    expect(resumir(solicitud, guardias).map((r) => r.cuota)).toEqual([1, 1]);
  });

  it('no divide por cero si nadie estuvo disponible', () => {
    const fuera = { ausencias: [{ desde: '2027-01-01', hasta: '2027-02-01', motivo: 'x' }] };
    const { solicitud, guardias } = plan('..', [persona('A', fuera)]);
    expect(resumir(solicitud, guardias)[0]).toMatchObject({ cuota: 0, saldo: 0 });
  });
});

describe('aplicar', () => {
  const { guardias } = plan('ABC', []);
  const letras = (g: Guardia[]) => g.map((x) => x.persona).join('');

  it('intercambia dos guardias sin tocar el plan original', () => {
    const cambio = { fecha: '2027-01-04', cede: 'A', recibe: 'C', aCambioDe: '2027-01-06' };
    expect(letras(aplicar(guardias, cambio))).toBe('CBA');
    expect(letras(guardias)).toBe('ABC');
  });

  it('reemplaza a una persona', () =>
    expect(letras(aplicar(guardias, { fecha: '2027-01-04', cede: 'A', recibe: 'C', aCambioDe: null }))).toBe('CBC'));

  it.each([
    ['la persona que cede ya no la tiene', { fecha: '2027-01-04', cede: 'B', recibe: 'C', aCambioDe: null }],
    ['quien recibe no tiene la otra', { fecha: '2027-01-04', cede: 'A', recibe: 'C', aCambioDe: '2027-01-05' }],
    ['la fecha no existe', { fecha: '2027-03-01', cede: 'A', recibe: 'C', aCambioDe: null }],
    ['es la misma persona', { fecha: '2027-01-04', cede: 'A', recibe: 'A', aCambioDe: null }],
  ])('rechaza el cambio si %s', (_, cambio) => expect(() => aplicar(guardias, cambio)).toThrow());
});

describe('opciones', () => {
  it('explica que alguien quedaría sin descanso', () => {
    const { solicitud, guardias } = plan('ABA', [persona('A'), persona('B')]);
    const lista = opciones(solicitud, guardias, '2027-01-05', ANTES_DE_TODO);
    expect(buscar(lista, 'A', null)!.impedimentos).toEqual(['A quedaría sin descanso por otra guardia cercana']);
  });

  it.each([
    [0, true],
    [1, true],
    [2, false],
  ])('con %i días de descanso, tomar una guardia dos días después: %s', (descanso, posible) => {
    const { solicitud, guardias } = plan('ACB', [persona('A'), persona('B'), persona('C')], descanso);
    const opcion = buscar(opciones(solicitud, guardias, '2027-01-06', ANTES_DE_TODO), 'A', null)!;
    expect(opcion.impedimentos.length === 0).toBe(posible);
  });

  it('respeta la última guardia del plan anterior', () => {
    const { solicitud, guardias } = plan('AB', [persona('A'), persona('B', { ultimaGuardia: '2027-01-03' })], 1);
    const lista = opciones(solicitud, guardias, '2027-01-04', ANTES_DE_TODO);
    expect(buscar(lista, 'B', '2027-01-05')!.impedimentos).toHaveLength(1);
  });

  it('permite intercambiar guardias seguidas aunque tomarla sin devolver la otra rompa el descanso', () => {
    const { solicitud, guardias } = plan('AB', [persona('A'), persona('B')]);
    const lista = opciones(solicitud, guardias, '2027-01-04', ANTES_DE_TODO);
    expect(buscar(lista, 'B', null)!.impedimentos).toHaveLength(1);
    expect(buscar(lista, 'B', '2027-01-05')!.impedimentos).toEqual([]);
  });

  it('revisa también las ausencias de quien cede', () => {
    const viaje = { ausencias: [{ desde: '2027-01-07', hasta: '2027-01-07', motivo: 'viaje' }] };
    const { solicitud, guardias } = plan('ACCB', [persona('A', viaje), persona('B'), persona('C')]);
    const opcion = buscar(opciones(solicitud, guardias, '2027-01-04', ANTES_DE_TODO), 'B', '2027-01-07')!;
    expect(opcion.impedimentos).toEqual(['A no está ese día (viaje)']);
  });

  it('pone primero lo que más equilibra', () => {
    // C lleva un punto de más y D uno de menos: conviene que la tome D.
    const { solicitud, guardias } = plan('A.B', [
      persona('A'),
      persona('B'),
      persona('C', { saldoPrevio: 1 }),
      persona('D', { saldoPrevio: -1 }),
    ]);
    const lista = opciones(solicitud, guardias, '2027-01-04', ANTES_DE_TODO).filter((o) => o.impedimentos.length === 0);
    expect(lista[0]!.cambio).toMatchObject({ recibe: 'D', aCambioDe: null });
    expect(lista[0]!.efecto).toBeLessThan(0);
    expect(buscar(lista, 'C', null)!.efecto).toBeGreaterThan(0);
  });

  it('a igual equilibrio, prefiere la fecha más cercana', () => {
    const { solicitud, guardias } = plan('ACBCCB', [persona('A'), persona('B'), persona('C')]);
    const intercambios = opciones(solicitud, guardias, '2027-01-04', ANTES_DE_TODO).filter(
      (o) => o.cambio.recibe === 'B' && o.cambio.aCambioDe,
    );
    expect(intercambios.map((o) => o.cambio.aCambioDe)).toEqual(['2027-01-06', '2027-01-09']);
  });

  it('un día sin cubrir solo se puede tomar', () => {
    const { solicitud, guardias } = plan('A..B', [persona('A'), persona('B')]);
    const lista = opciones(solicitud, guardias, '2027-01-05', ANTES_DE_TODO);
    expect(lista.map((o) => [o.cambio.recibe, o.cambio.aCambioDe, o.impedimentos.length])).toEqual([
      ['B', null, 0],
      ['A', null, 1],
    ]);
  });

  it('no ofrece devolver una guardia que ya pasó', () => {
    const { solicitud, guardias } = plan('BCACB', [persona('A'), persona('B'), persona('C')]);
    const devueltas = (fecha: string) =>
      opciones(solicitud, guardias, fecha, '2027-01-06').filter((o) => o.cambio.recibe === 'B').map((o) => o.cambio.aCambioDe);
    expect(devueltas('2027-01-06').sort()).toEqual(['2027-01-08', null]);
    expect(devueltas('2027-01-05').sort()).toEqual(['2027-01-04', null]);
  });

  it('ninguna opción posible del ejemplo rompe una regla, revisado aparte', () => {
    const { solicitud, guardias } = EJEMPLO;
    let revisadas = 0;
    for (const { fecha } of guardias) {
      for (const o of opciones(solicitud, guardias, fecha, ANTES_DE_TODO)) {
        const despues = aplicar(guardias, o.cambio);
        const valido = solicitud.personas.every((p) => {
          const fechas = despues.filter((g) => g.persona === p.nombre).map((g) => g.fecha);
          const conAnterior = p.ultimaGuardia ? [p.ultimaGuardia, ...fechas] : fechas;
          return (
            fechas.every((f) => p.ausencias.every((a) => f < a.desde || f > a.hasta)) &&
            conAnterior.every((f, i) => i === 0 || diasEntre(conAnterior[i - 1]!, f) > solicitud.descansoDias)
          );
        });
        expect(o.impedimentos.length === 0, JSON.stringify(o.cambio)).toBe(valido);
        revisadas++;
      }
    }
    expect(revisadas).toBeGreaterThan(500);
  });
});

describe('siguientePlan', () => {
  it('sigue al día siguiente con los saldos después de los cambios', () => {
    const largas = { ausencias: [{ desde: '2027-01-06', hasta: '2027-01-10', motivo: 'viaje' }] };
    const cortas = { ausencias: [{ desde: '2027-01-04', hasta: '2027-01-04', motivo: 'cita' }] };
    const { solicitud, guardias } = plan('AB', [persona('A', largas), persona('B', cortas)], 0, [1, 3]);
    const cambiadas = aplicar(guardias, { fecha: '2027-01-05', cede: 'B', recibe: 'A', aCambioDe: null });
    const siguiente = siguientePlan(solicitud, cambiadas);
    expect(siguiente).toMatchObject({ inicio: '2027-01-06', fin: '2027-01-07' });
    expect(siguiente.personas).toEqual([
      { nombre: 'A', ...largas, saldoPrevio: 1.33, ultimaGuardia: '2027-01-05' },
      { nombre: 'B', ausencias: [], saldoPrevio: -1.33, ultimaGuardia: null },
    ]);
  });
});
