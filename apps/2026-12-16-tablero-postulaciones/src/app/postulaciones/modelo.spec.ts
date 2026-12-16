import {
  calcularEstadisticas,
  diasEntre,
  esPostulacion,
  filtrar,
  necesitaSeguimiento,
  Postulacion,
} from './modelo';

function postulacion(cambios: Partial<Postulacion> = {}): Postulacion {
  return {
    id: '1',
    empresa: 'Acme',
    cargo: 'Desarrollador .NET Junior',
    modalidad: 'remoto',
    salario: 3_500_000,
    enlace: null,
    fechaPostulacion: '2026-12-01',
    etapa: 'postulado',
    actualizada: '2026-12-01',
    ...cambios,
  };
}

describe('diasEntre', () => {
  it('cuenta días calendario, incluso cruzando de mes y de año', () => {
    expect(diasEntre('2026-12-01', '2026-12-11')).toBe(10);
    expect(diasEntre('2026-12-25', '2027-01-04')).toBe(10);
    expect(diasEntre('2026-12-16', '2026-12-16')).toBe(0);
  });
});

describe('necesitaSeguimiento', () => {
  it('avisa cuando una postulación activa lleva 10 días o más sin cambios', () => {
    expect(necesitaSeguimiento(postulacion(), '2026-12-11')).toBe(true);
    expect(necesitaSeguimiento(postulacion(), '2026-12-10')).toBe(false);
  });

  it('no avisa en etapas cerradas (oferta o descartado)', () => {
    expect(necesitaSeguimiento(postulacion({ etapa: 'oferta' }), '2027-01-30')).toBe(false);
    expect(necesitaSeguimiento(postulacion({ etapa: 'descartado' }), '2027-01-30')).toBe(false);
  });

  it('cuenta desde el último cambio de etapa, no desde la postulación', () => {
    const p = postulacion({ etapa: 'entrevista', actualizada: '2026-12-08' });
    expect(necesitaSeguimiento(p, '2026-12-15')).toBe(false);
    expect(necesitaSeguimiento(p, '2026-12-18')).toBe(true);
  });

  it('permite cambiar el umbral', () => {
    expect(necesitaSeguimiento(postulacion(), '2026-12-06', 5)).toBe(true);
  });
});

describe('calcularEstadisticas', () => {
  it('devuelve ceros con el tablero vacío (sin dividir por cero)', () => {
    expect(calcularEstadisticas([], '2026-12-16')).toEqual({
      total: 0,
      activas: 0,
      ofertas: 0,
      tasaRespuesta: 0,
      pendientesSeguimiento: 0,
    });
  });

  it('calcula activas, ofertas, tasa de respuesta y seguimientos', () => {
    const lista = [
      postulacion({ id: 'a' }),
      postulacion({ id: 'b', etapa: 'entrevista', actualizada: '2026-12-15' }),
      postulacion({ id: 'c', etapa: 'oferta' }),
      postulacion({ id: 'd', etapa: 'descartado' }),
    ];
    expect(calcularEstadisticas(lista, '2026-12-16')).toEqual({
      total: 4,
      activas: 2,
      ofertas: 1,
      tasaRespuesta: 50,
      pendientesSeguimiento: 1,
    });
  });
});

describe('filtrar', () => {
  const lista = [
    postulacion({ id: 'a', empresa: 'Bancolombia', cargo: 'Analista QA', modalidad: 'hibrido' }),
    postulacion({ id: 'b', empresa: 'Rappi', cargo: 'Desarrollador Angular', modalidad: 'remoto' }),
    postulacion({ id: 'c', empresa: 'Compañía Ñandú', cargo: 'Técnico de soporte', modalidad: 'presencial' }),
  ];

  it('busca en empresa y cargo sin importar mayúsculas ni tildes', () => {
    expect(filtrar(lista, { texto: 'ANGULAR', modalidad: 'todas' }).map((p) => p.id)).toEqual(['b']);
    expect(filtrar(lista, { texto: 'tecnico', modalidad: 'todas' }).map((p) => p.id)).toEqual(['c']);
    expect(filtrar(lista, { texto: 'compania', modalidad: 'todas' }).map((p) => p.id)).toEqual(['c']);
  });

  it('filtra por modalidad y combina con el texto', () => {
    expect(filtrar(lista, { texto: '', modalidad: 'hibrido' }).map((p) => p.id)).toEqual(['a']);
    expect(filtrar(lista, { texto: 'qa', modalidad: 'remoto' })).toEqual([]);
  });

  it('sin filtros devuelve todo', () => {
    expect(filtrar(lista, { texto: '  ', modalidad: 'todas' })).toHaveLength(3);
  });
});

describe('esPostulacion', () => {
  it('acepta una postulación completa', () => {
    expect(esPostulacion(postulacion())).toBe(true);
  });

  it.each([
    ['null', null],
    ['un texto', 'hola'],
    ['empresa vacía', postulacion({ empresa: '  ' })],
    ['etapa desconocida', { ...postulacion(), etapa: 'contratado' }],
    ['modalidad desconocida', { ...postulacion(), modalidad: 'luna' }],
    ['salario negativo', postulacion({ salario: -1 })],
    ['fecha con otro formato', postulacion({ fechaPostulacion: '01/12/2026' })],
  ])('rechaza %s', (_nombre, valor) => {
    expect(esPostulacion(valor)).toBe(false);
  });
});
