import { diasEntre, Fecha, sumarDias } from './fechas';
import { cobertura, DIAS_DE_CIERRE, Intento, nivel, proximoRepaso, resultado } from './progreso';

const HOY = '2026-12-27';

/** Intento con `cubiertos` de 4 puntos. */
function intento(fecha: Fecha, cubiertos: number): Intento {
  return { fecha, cubiertos, omitidos: Array(4 - cubiertos).fill('x') };
}
const bien = (fecha: Fecha) => intento(fecha, 4);

describe('resultado de un intento', () => {
  it.each([
    [4, 'dominada'],
    [3, 'dominada'],
    [2, 'parcial'],
    [1, 'fallida'],
    [0, 'fallida'],
  ])('%i de 4 puntos es %s', (cubiertos, esperado) => {
    expect(resultado(intento(HOY, cubiertos))).toBe(esperado);
  });

  it('un intento sin puntos no divide por cero', () => {
    expect(cobertura({ fecha: HOY, cubiertos: 0, omitidos: [] })).toBe(0);
  });
});

describe('nivel', () => {
  it('sube uno por cada día dominado, hasta 5', () => {
    const dias = Array.from({ length: 7 }, (_, i) => bien(sumarDias(HOY, i)));
    expect(dias.map((_, i) => nivel(dias.slice(0, i + 1)))).toEqual([1, 2, 3, 4, 5, 5, 5]);
  });

  it('lo parcial mantiene el nivel y lo fallido lo reinicia', () => {
    const base = [bien('2026-12-20'), bien('2026-12-21')];
    expect(nivel([...base, intento('2026-12-24', 2)])).toBe(2);
    expect(nivel([...base, intento('2026-12-24', 1)])).toBe(0);
  });

  it('repetir el mismo día no sube de nivel dos veces', () => {
    expect(nivel([bien(HOY), bien(HOY)])).toBe(1);
    expect(nivel([intento(HOY, 0), bien(HOY), bien(HOY)])).toBe(1);
  });
});

describe('próximo repaso', () => {
  const repaso = (intentos: Intento[], entrevista: Fecha | null = null, hoy = HOY) =>
    proximoRepaso('a', intentos, entrevista, hoy);

  it('no existe si nunca se respondió', () => expect(repaso([])).toBeNull());

  it('es hoy mismo si se falló', () => expect(repaso([intento(HOY, 1)])).toBe(HOY));

  it('sin entrevista usa el intervalo del nivel', () => {
    expect(repaso([bien(HOY)])).toBe('2026-12-28');
    expect(repaso([bien('2026-12-24'), bien('2026-12-25'), bien(HOY)])).toBe('2027-01-03');
  });

  it('se adelanta al cierre si el intervalo pasa de la entrevista', () => {
    const tres = [bien('2026-12-24'), bien('2026-12-25'), bien(HOY)];
    const fecha = repaso(tres, '2027-01-03')!;
    const antes = diasEntre(fecha, '2027-01-02');
    expect(antes).toBeGreaterThanOrEqual(0);
    expect(antes).toBeLessThan(DIAS_DE_CIERRE);
    expect(fecha > HOY).toBe(true);
  });

  it('no se repite si ya se vio en los días de cierre', () => {
    const tres = [bien('2026-12-20'), bien('2026-12-22'), bien(HOY)];
    expect(repaso(tres, '2026-12-29')).toBe('2027-01-03');
  });

  it('ignora una entrevista que ya pasó', () => {
    const tres = [bien('2026-12-14'), bien('2026-12-15'), bien('2026-12-16')];
    expect(repaso(tres, '2026-12-23', '2026-12-23')! < '2026-12-23').toBe(true);
    expect(repaso(tres, '2026-12-23', '2026-12-24')).toBe('2026-12-23');
  });
});
