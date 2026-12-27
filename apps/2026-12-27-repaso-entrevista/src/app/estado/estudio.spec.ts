import { TestBed } from '@angular/core/testing';
import { BANCO } from '../dominio/banco';
import { TEMAS } from '../dominio/tarjeta';
import { ALMACEN, CLAVE, Estudio, RELOJ, sanear } from './estudio';

describe('Estudio', () => {
  let ahora: Date;

  beforeEach(() => {
    localStorage.clear();
    ahora = new Date(2026, 11, 27, 22, 0);
  });

  function iniciar(almacen?: Partial<Storage>): Estudio {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RELOJ, useValue: () => ahora },
        ...(almacen ? [{ provide: ALMACEN, useValue: almacen }] : []),
      ],
    });
    return TestBed.inject(Estudio);
  }

  it('recuerda intentos, entrevista, temas y preguntas propias', () => {
    const uno = iniciar();
    uno.registrar(BANCO[0], [true, false, true]);
    uno.fijarEntrevista('2027-01-10');
    uno.alternarTema('react');
    uno.guardarPropia({ tema: 'sql', pregunta: '¿Qué es una vista?', puntos: ['Consulta'] });

    const dos = iniciar();
    expect(dos.historial()[BANCO[0].id]).toEqual([
      { fecha: '2026-12-27', cubiertos: 2, omitidos: [BANCO[0].puntos[1]] },
    ]);
    expect(dos.entrevista()).toBe('2027-01-10');
    expect(dos.temas()).not.toContain('react');
    expect(dos.tarjetas()[0].pregunta).toBe('¿Qué es una vista?');
  });

  it('una fecha vacía o incompleta quita la entrevista', () => {
    const estudio = iniciar();
    estudio.fijarEntrevista('2027-01-10');
    estudio.fijarEntrevista('');
    expect(estudio.entrevista()).toBeNull();
  });

  it('borrar una pregunta propia borra también su historial', () => {
    const estudio = iniciar();
    estudio.guardarPropia({ tema: 'sql', pregunta: '¿?', puntos: ['a'] });
    const propia = estudio.tarjetas()[0];
    estudio.registrar(propia, [true]);
    estudio.borrarPropia(propia.id);
    expect(estudio.historial()).toEqual({});
    expect(estudio.tarjetas()).toHaveLength(BANCO.length);
  });

  it('registra con la fecha real aunque la página lleve abierta desde ayer', () => {
    const estudio = iniciar();
    ahora = new Date(2026, 11, 28, 0, 5);
    expect(estudio.registrar(BANCO[0], []).fecha).toBe('2026-12-28');
  });

  it('actualiza el día al volver a la pestaña', () => {
    const estudio = iniciar();
    ahora = new Date(2026, 11, 28, 7, 0);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(estudio.hoy()).toBe('2026-12-28');
  });

  it('toma los cambios que hizo otra pestaña', () => {
    const estudio = iniciar();
    localStorage.setItem(CLAVE, JSON.stringify({ entrevista: '2027-02-01' }));
    window.dispatchEvent(new StorageEvent('storage', { key: CLAVE }));
    expect(estudio.entrevista()).toBe('2027-02-01');
  });

  it('sigue funcionando si el navegador no deja guardar', () => {
    const estudio = iniciar({
      getItem: () => null,
      setItem: () => {
        throw new Error('sin espacio');
      },
    });
    estudio.fijarEntrevista('2027-01-10');
    expect(estudio.entrevista()).toBe('2027-01-10');
    expect(estudio.errorAlGuardar()).toBe(true);
  });

  it('arranca limpio si lo guardado no es JSON', () => {
    localStorage.setItem(CLAVE, '{dañado');
    expect(iniciar().temas()).toHaveLength(TEMAS.length);
  });
});

describe('sanear', () => {
  it.each([null, 5, 'texto', []])('de %j devuelve el estado inicial', (valor) => {
    expect(sanear(valor)).toEqual({
      propias: [],
      historial: {},
      entrevista: null,
      temas: TEMAS.map((t) => t.id),
    });
  });

  it('conserva lo válido y descarta lo demás', () => {
    const bueno = { fecha: '2026-12-27', cubiertos: 1, omitidos: ['b'] };
    const propia = { id: 'x', tema: 'sql', pregunta: '¿?', puntos: ['a'] };
    expect(
      sanear({
        propias: [propia, { ...propia, tema: 'cobol' }, { ...propia, puntos: [] }],
        historial: {
          a: [bueno, { ...bueno, fecha: '2026-02-30' }, { ...bueno, cubiertos: -1 }],
          b: 'nada',
        },
        entrevista: 'pronto',
        temas: ['sql', 'cobol'],
      }),
    ).toEqual({ propias: [propia], historial: { a: [bueno] }, entrevista: null, temas: ['sql'] });
  });

  it('respeta que no haya temas activos', () => {
    expect(sanear({ temas: [] }).temas).toEqual([]);
  });
});
