import { CLAVES, fechaLocal, resumir } from './dia';

const HOY = '2026-12-29';
type Datos = Partial<Record<keyof typeof CLAVES, unknown>>;

function almacen(datos: Datos) {
  const porClave = Object.fromEntries(
    Object.entries(datos).map(([k, v]) => [CLAVES[k as keyof typeof CLAVES], typeof v === 'string' ? v : JSON.stringify(v)]),
  );
  return { getItem: (clave: string) => porClave[clave] ?? null };
}
const p = (empresa: string, etapa: string, actualizada = HOY) => ({ empresa, etapa, actualizada });
const perfil = { habilidades: 'Java' };
const ids = (datos: Datos) => resumir(almacen(datos), HOY).pendientes.map((x) => x.id);
const textoDe = (datos: Datos, id: string) => resumir(almacen(datos), HOY).pendientes.find((x) => x.id === id)?.texto;

describe('resumir', () => {
  it('sin datos propone completar el perfil y agregar la primera postulación', () => {
    expect(ids({})).toEqual(['perfil', 'primera']);
  });

  it('con todo al día no hay pendientes', () => {
    expect(ids({ perfil, tablero: [p('Acme', 'postulado')] })).toEqual([]);
  });

  it('cuenta totales, activas y ofertas', () => {
    const tablero = [p('A', 'postulado'), p('B', 'oferta'), p('C', 'descartado'), p('D', 'prueba-tecnica')];
    expect(resumir(almacen({ tablero }), HOY).postulaciones).toEqual({ total: 4, activas: 2, ofertas: 1 });
  });

  it('pide seguimiento desde el día 10, solo de los procesos activos', () => {
    const tablero = [
      p('Nueve', 'postulado', '2026-12-20'),
      p('Diez', 'entrevista', '2026-12-19'),
      p('Vieja', 'descartado', '2026-11-01'),
    ];
    expect(textoDe({ tablero }, 'seguimiento')).toBe('1 postulación lleva 10 días o más sin cambios: Diez.');
  });

  it('resume los nombres cuando son muchos', () => {
    const tablero = ['A', 'B', 'C', 'D', 'E'].map((e) => p(e, 'postulado', '2026-12-01'));
    expect(textoDe({ tablero }, 'seguimiento')).toContain('5 postulaciones llevan');
    expect(textoDe({ tablero }, 'seguimiento')).toContain('A, B, C y 2 más.');
  });

  it.each([
    ['2026-12-29', 'Tu entrevista es hoy.'],
    ['2026-12-30', 'Tu entrevista es mañana.'],
    ['2027-01-02', 'Faltan 4 días para tu entrevista.'],
  ])('cuenta los días hasta la entrevista del %s', (entrevista, esperado) => {
    expect(textoDe({ repaso: { entrevista } }, 'entrevista')).toBe(esperado);
  });

  it('si la fecha ya pasó y hay procesos en entrevista, pide una nueva', () => {
    const datos = { perfil, repaso: { entrevista: '2026-12-20' }, tablero: [p('Acme', 'entrevista')] };
    expect(ids(datos)).toEqual(['sin-fecha']);
  });

  it('compara ofertas solo cuando hay más de una', () => {
    expect(ids({ perfil, tablero: [p('A', 'oferta')] })).toEqual([]);
    expect(ids({ perfil, tablero: [p('A', 'oferta'), p('B', 'oferta')] })).toEqual(['ofertas']);
  });

  it('ignora datos dañados de otras apps', () => {
    expect(ids({ tablero: '{roto', perfil: '[]', repaso: 'null' })).toEqual(['perfil', 'primera']);
    expect(ids({ perfil, tablero: [null, 5, { etapa: 'postulado', actualizada: 'ayer' }] })).toEqual([]);
  });
});

it('fechaLocal usa la fecha local', () => {
  expect(fechaLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
});
