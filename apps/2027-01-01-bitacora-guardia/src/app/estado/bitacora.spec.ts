import { TestBed } from '@angular/core/testing';
import { SIN_APUNTES } from '../dominio/atencion';
import { aLocal, deLocal, HORA, MINUTO } from '../dominio/tiempo';
import { ALMACEN, Bitacora, CLAVE, RELOJ, sanear } from './bitacora';

describe('Bitacora', () => {
  const t = (local: string) => deLocal(local)!;
  let ahora: number;

  beforeEach(() => {
    localStorage.clear();
    ahora = t('2027-01-01T02:10');
  });

  function iniciar(almacen?: Partial<Storage>): Bitacora {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: RELOJ, useValue: () => ahora },
        ...(almacen ? [{ provide: ALMACEN, useValue: almacen }] : []),
      ],
    });
    return TestBed.inject(Bitacora);
  }

  it('la atención sigue contando si se cierra y se vuelve a abrir', () => {
    const uno = iniciar();
    uno.empezar();
    uno.anotar({ motivo: 'Cola detenida' });

    ahora += 50 * MINUTO;
    const dos = iniciar();
    expect(dos.enCurso()).toMatchObject({ motivo: 'Cola detenida' });
    expect(dos.terminar()).toBeNull();

    const [a] = iniciar().atenciones();
    expect([aLocal(a.inicio), aLocal(a.fin)]).toEqual(['2027-01-01T02:10', '2027-01-01T03:00']);
  });

  it('empezar dos veces no reinicia el cronómetro', () => {
    const b = iniciar();
    b.empezar();
    ahora += 5 * MINUTO;
    b.empezar();
    expect(b.enCurso()!.inicio).toBe(t('2027-01-01T02:10'));
  });

  it('se puede cerrar sin apuntes y queda por completar', () => {
    const b = iniciar();
    b.empezar();
    ahora += MINUTO;
    b.terminar();
    expect(b.porCompletar()).toHaveLength(1);

    const [a] = b.atenciones();
    b.guardar({ ...a, servicio: ' Pagos ', motivo: 'Cola  detenida', resultado: 'resuelta' }, a.id);
    expect(b.porCompletar()).toEqual([]);
    expect(b.atenciones()[0]).toMatchObject({ servicio: 'Pagos', motivo: 'Cola detenida' });
  });

  it('una atención recién cerrada se puede corregir aunque el redondeo la adelante', () => {
    const b = iniciar();
    for (let i = 0; i < 2; i++) {
      b.empezar();
      ahora += 5_000;
      b.terminar();
    }
    const [ultima] = b.atenciones();
    expect(b.guardar({ ...ultima, motivo: 'Prueba' }, ultima.id)).toBeNull();
  });

  it('si se olvidó detenerla, pide la hora real', () => {
    const b = iniciar();
    b.empezar();
    ahora += 25 * HORA;
    expect(b.terminar()).toContain('24 horas');
    expect(b.enCurso()).not.toBeNull();
    expect(b.terminar(t('2027-01-01T02:00'))).toContain('después de empezar');
    expect(b.terminar(ahora + HORA)).toContain('futuro');
    expect(b.terminar(t('2027-01-01T03:00'))).toBeNull();
    expect(b.atenciones()[0].fin).toBe(t('2027-01-01T03:00'));
  });

  it('no guarda a mano una atención cruzada, pero sí deja corregir la misma', () => {
    const b = iniciar();
    const tramo = {
      ...SIN_APUNTES,
      inicio: t('2026-12-31T20:00'),
      fin: t('2026-12-31T21:00'),
    };
    expect(b.guardar(tramo)).toBeNull();
    expect(b.guardar(tramo)).toContain('Se cruza');
    const { id } = b.atenciones()[0];
    expect(b.guardar({ ...tramo, fin: t('2026-12-31T20:30') }, id)).toBeNull();
    expect(b.atenciones()).toHaveLength(1);
  });

  it('descartar no deja rastro y borrar quita solo esa', () => {
    const b = iniciar();
    b.empezar();
    b.descartar();
    expect([b.enCurso(), b.atenciones()]).toEqual([null, []]);

    b.guardar({ ...SIN_APUNTES, inicio: ahora - HORA, fin: ahora });
    b.guardar({ ...SIN_APUNTES, inicio: ahora - 3 * HORA, fin: ahora - 2 * HORA });
    b.borrar(b.atenciones()[0].id);
    expect(b.atenciones().map((a) => a.inicio)).toEqual([ahora - 3 * HORA]);
  });

  it('toma los cambios que hizo otra pestaña', () => {
    const b = iniciar();
    localStorage.setItem(CLAVE, JSON.stringify({ nombre: 'Ana' }));
    window.dispatchEvent(new StorageEvent('storage', { key: CLAVE }));
    expect(b.nombre()).toBe('Ana');
  });

  it('sigue funcionando si el navegador no deja guardar', () => {
    const b = iniciar({
      getItem: () => null,
      setItem: () => {
        throw new Error('sin espacio');
      },
    });
    b.empezar();
    expect(b.enCurso()).not.toBeNull();
    expect(b.errorAlGuardar()).toBe(true);
  });

  it('arranca limpio si lo guardado no es JSON', () => {
    localStorage.setItem(CLAVE, '{dañado');
    expect(iniciar().atenciones()).toEqual([]);
  });
});

describe('sanear', () => {
  it.each([null, 5, 'texto', []])('de %j devuelve el estado inicial', (valor) =>
    expect(sanear(valor)).toEqual({ nombre: '', enCurso: null, atenciones: [] }),
  );

  it('conserva lo válido y descarta lo demás', () => {
    const inicio = deLocal('2027-01-01T02:00')!;
    const buena = { ...SIN_APUNTES, id: 'a', inicio, fin: inicio + HORA };
    const datos = sanear({
      nombre: 7,
      enCurso: { inicio: 'ayer' },
      atenciones: [
        buena,
        { ...buena, fin: inicio },
        { ...buena, id: 3 },
        { ...buena, inicio: 5 },
        { ...buena, id: 'b', resultado: 'otro', nota: null },
      ],
    });
    expect(datos).toEqual({
      nombre: '',
      enCurso: null,
      atenciones: [buena, { ...buena, id: 'b' }],
    });
  });
});
