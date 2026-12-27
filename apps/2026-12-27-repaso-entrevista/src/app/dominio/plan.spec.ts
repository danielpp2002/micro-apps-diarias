import { BANCO } from './banco';
import { diasEntre, Fecha, sumarDias } from './fechas';
import {
  avancePorTema,
  Historial,
  intercalarTemas,
  nuevasParaHoy,
  planDelDia,
  puntosDebiles,
} from './plan';
import { DIAS_DE_CIERRE, Intento } from './progreso';
import { Tarjeta, TemaId } from './tarjeta';

const HOY = '2026-12-27';

function tarjeta(id: string, tema: TemaId = 'java'): Tarjeta {
  return { id, tema, pregunta: `¿${id}?`, puntos: ['p1', 'p2', 'p3', 'p4'] };
}
function intento(fecha: Fecha, cubiertos = 4): Intento {
  return { fecha, cubiertos, omitidos: ['p1', 'p2', 'p3', 'p4'].slice(cubiertos) };
}
const ids = (tarjetas: Tarjeta[]) => tarjetas.map((t) => t.id);

describe('cola del día', () => {
  it('pone primero lo más atrasado, luego lo nuevo y al final lo fallado hoy', () => {
    const plan = planDelDia(
      ['nueva', 'fallada', 'reciente', 'atrasada', 'futura'].map((id) => tarjeta(id)),
      {
        fallada: [intento(HOY, 0)],
        reciente: [intento('2026-12-26')],
        atrasada: [intento('2026-12-20')],
        futura: [intento('2026-12-25'), intento('2026-12-26')],
      },
      null,
      HOY,
    );
    expect(ids(plan.cola)).toEqual(['atrasada', 'reciente', 'nueva', 'fallada']);
    expect(plan.siguiente).toEqual({ fecha: '2026-12-29', cantidad: 1 });
  });

  it('entre las falladas va primero la que menos se ha reintentado', () => {
    const historial = { a: [intento(HOY, 0), intento(HOY, 0)], b: [intento(HOY, 0)] };
    const plan = planDelDia([tarjeta('a'), tarjeta('b')], historial, null, HOY);
    expect(ids(plan.reintentos)).toEqual(['b', 'a']);
  });

  it('sin preguntas no hay plan ni siguiente repaso', () => {
    expect(planDelDia([], {}, null, HOY)).toMatchObject({ cola: [], siguiente: null });
  });
});

describe('preguntas nuevas por día', () => {
  it.each([
    ['sin entrevista van 5', 32, 0, null, 5],
    ['descuenta las que ya se vieron hoy', 29, 3, null, 2],
    ['no pasa de las que quedan', 2, 0, null, 2],
    ['acelera si la entrevista está cerca', 32, 0, '2026-12-31', 11],
    ['la cuota no crece al avanzar el mismo día', 22, 10, '2026-12-31', 1],
    ['con entrevista lejana sigue en 5', 32, 0, '2027-03-01', 5],
    ['si la entrevista es mañana, todas', 32, 0, '2026-12-28', 32],
    ['el día de la entrevista, ninguna', 32, 0, HOY, 0],
    ['si la entrevista ya pasó, 5', 32, 0, '2026-12-01', 5],
  ])('%s', (_, sinVer, vistas, entrevista, esperado) => {
    expect(nuevasParaHoy(sinVer, vistas, entrevista, HOY)).toBe(esperado);
  });

  it('alterna los temas', () => {
    const lista = [
      tarjeta('j1'),
      tarjeta('j2'),
      tarjeta('j3'),
      tarjeta('s1', 'sql'),
      tarjeta('q1', 'qa'),
      tarjeta('q2', 'qa'),
    ];
    expect(ids(intercalarTemas(lista))).toEqual(['j1', 's1', 'q1', 'j2', 'q2', 'j3']);
    expect(intercalarTemas([])).toEqual([]);
  });
});

describe('variedad del primer día', () => {
  it('responder una pregunta no reinicia los turnos de los temas', () => {
    const historial: Record<string, Intento[]> = {};
    const temas: TemaId[] = [];
    for (let i = 0; i < 5; i++) {
      const [t] = planDelDia(BANCO, historial, null, HOY).cola;
      historial[t.id] = [{ fecha: HOY, cubiertos: t.puntos.length, omitidos: [] }];
      temas.push(t.tema);
    }
    expect(temas).toEqual(['java', 'dotnet', 'angular', 'react', 'sql']);
  });
});

describe('simulación hasta la entrevista', () => {
  /** Estudia todos los días; falla el primer intento de cada pregunta que indique `falla`. */
  function simular(dias: number, falla: (i: number) => boolean) {
    const entrevista = sumarDias(HOY, dias);
    const historial: Record<string, Intento[]> = {};
    const carga: number[] = [];
    for (let hoy = HOY; hoy < entrevista; hoy = sumarDias(hoy, 1)) {
      let hechas = 0;
      for (;;) {
        const [t] = planDelDia(BANCO, historial, entrevista, hoy).cola;
        if (!t) break;
        const previos = historial[t.id] ?? [];
        const mal = previos.length === 0 && falla(BANCO.indexOf(t));
        const cubiertos = mal ? 0 : t.puntos.length;
        historial[t.id] = [
          ...previos,
          { fecha: hoy, cubiertos, omitidos: t.puntos.slice(cubiertos) },
        ];
        if (++hechas > 200) throw new Error('El repaso no termina');
      }
      carga.push(hechas);
    }
    return { historial: historial as Historial, carga, vispera: sumarDias(entrevista, -1) };
  }

  it.each([1, 2, 3, 4, 5, 7, 10, 15, 21, 30, 45, 90])(
    'con %i días, todas las preguntas se ven en los días de cierre',
    (dias) => {
      const { historial, vispera } = simular(dias, (i) => i % 3 === 0);
      for (const t of BANCO) {
        const ultima = historial[t.id].at(-1)!.fecha;
        expect(diasEntre(ultima, vispera), t.id).toBeLessThan(DIAS_DE_CIERRE);
      }
    },
  );

  it('con dos semanas o más, el cierre no junta todo en un solo día', () => {
    for (const dias of [14, 21, 30, 60]) {
      const { carga } = simular(dias, () => false);
      expect(Math.max(...carga), `${dias} días`).toBeLessThan(BANCO.length * 0.75);
    }
  });
});

describe('avance', () => {
  const lista = [tarjeta('a'), tarjeta('b'), tarjeta('c', 'sql')];

  it('promedia el último intento y cuenta lo no visto como cero', () => {
    const historial = { a: [intento('2026-12-20', 0), intento(HOY, 3)] };
    expect(avancePorTema(lista, historial)).toEqual([
      { tema: 'java', total: 2, vistas: 1, porcentaje: 38 },
      { tema: 'sql', total: 1, vistas: 0, porcentaje: 0 },
    ]);
  });

  it('los puntos débiles salen del último intento, con lo peor primero', () => {
    const historial = {
      a: [intento('2026-12-20', 0), intento(HOY, 3)],
      b: [intento(HOY, 4)],
      c: [intento(HOY, 1)],
    };
    expect(puntosDebiles(lista, historial).map((d) => [d.tarjeta.id, d.puntos])).toEqual([
      ['c', ['p2', 'p3', 'p4']],
      ['a', ['p4']],
    ]);
  });

  it('olvida los puntos que se editaron después', () => {
    const editada = { ...tarjeta('a'), puntos: ['p1', 'otro'] };
    expect(puntosDebiles([editada], { a: [intento(HOY, 2)] })).toEqual([]);
  });
});
