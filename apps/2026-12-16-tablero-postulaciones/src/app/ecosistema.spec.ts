import { enlaceA, postulacionRecibida, siguientePaso } from './ecosistema';
import { Etapa, Postulacion } from './postulaciones/modelo';

const p = (etapa: Etapa, extra: Partial<Postulacion> = {}): Postulacion => ({
  id: '1',
  empresa: 'Café & Té',
  cargo: 'QA',
  modalidad: 'hibrido',
  salario: 4000000,
  enlace: null,
  fechaPostulacion: '2026-12-01',
  etapa,
  actualizada: '2026-12-01',
  ...extra,
});

describe('enlaceA', () => {
  it('sin ecosistema no hay enlace', () => {
    expect(enlaceA('carta', {}, '/')).toBeNull();
    expect(enlaceA('carta', {}, '/index.html')).toBeNull();
  });

  it('respeta un prefijo, codifica los datos y omite los vacíos', () => {
    expect(
      enlaceA('carta', { empresa: 'Café & Té', cargo: '', x: null }, '/repo/apps/tablero/'),
    ).toBe('/repo/apps/carta/?empresa=Caf%C3%A9+%26+T%C3%A9');
  });
});

describe('siguientePaso', () => {
  const ruta = '/apps/tablero/';

  it.each<[Etapa, string | undefined, string | undefined]>([
    ['postulado', 'Escribir carta', '/apps/carta/?empresa=Caf%C3%A9+%26+T%C3%A9&cargo=QA'],
    ['entrevista', 'Repasar preguntas', '/apps/repaso/'],
    ['prueba-tecnica', 'Repasar preguntas', '/apps/repaso/'],
    [
      'oferta',
      'Comparar oferta',
      '/apps/comparador/?nombre=Caf%C3%A9+%26+T%C3%A9&salario=4000000&dias=3',
    ],
    ['descartado', undefined, undefined],
  ])('en %s propone %s', (etapa, texto, enlace) => {
    const paso = siguientePaso(p(etapa), ruta);
    expect(paso?.texto).toBe(texto);
    expect(paso?.enlace).toBe(enlace);
  });

  it('una oferta remota sin salario envía 0 días y omite el salario', () => {
    const paso = siguientePaso(p('oferta', { modalidad: 'remoto', salario: null }), ruta);
    expect(paso?.enlace).toBe('/apps/comparador/?nombre=Caf%C3%A9+%26+T%C3%A9&dias=0');
  });
});

describe('postulacionRecibida', () => {
  it('lee los campos válidos', () => {
    expect(
      postulacionRecibida(
        '?empresa=Acme&cargo=QA&salario=3000000&modalidad=presencial&enlace=https://a.co/1',
      ),
    ).toEqual({
      empresa: 'Acme',
      cargo: 'QA',
      salario: 3000000,
      modalidad: 'presencial',
      enlace: 'https://a.co/1',
    });
  });

  it('descarta lo que no se entiende', () => {
    expect(
      postulacionRecibida('?empresa=Acme&salario=-5&modalidad=luna&enlace=javascript:alert(1)'),
    ).toEqual({ empresa: 'Acme' });
  });

  it('sin empresa ni cargo no hay nada que recibir', () => {
    expect(postulacionRecibida('')).toBeNull();
    expect(postulacionRecibida('?utm_source=x&salario=5')).toBeNull();
  });
});
