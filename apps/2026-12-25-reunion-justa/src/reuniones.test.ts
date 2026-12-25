import {
  cambiosDeHora,
  estadoEn,
  evaluarAsistencia,
  horariosDelDia,
  mejoresHorarios,
  planificarSemanas,
  validarParticipante,
  type Participante,
} from './reuniones';
import { instanteDesdeLocal } from './zonas';

const persona = (id: string, zona: string, inicio = 9, fin = 17): Participante => ({
  id,
  nombre: id,
  zona,
  inicio: inicio * 60,
  fin: fin * 60,
});

const bogota = persona('bogota', 'America/Bogota');
const madrid = persona('madrid', 'Europe/Madrid');
const sidney = persona('sidney', 'Australia/Sydney');
const LUNES = '2027-01-18';

describe('estadoEn', () => {
  const lunes = (hora: number) => estadoEn(bogota, { fecha: LUNES, minutos: hora * 60, diaSemana: 1 });
  const sabado = (hora: number) => estadoEn(bogota, { fecha: '2027-01-23', minutos: hora * 60, diaSemana: 6 });

  it.each([
    [6.75, 'noche'],
    [7, 'borde'],
    [8.75, 'borde'],
    [9, 'laboral'],
    [16.75, 'laboral'],
    [17, 'borde'],
    [18.75, 'borde'],
    [19, 'fuera'],
    [21.75, 'fuera'],
    [22, 'noche'],
  ])('lunes a las %d es %s', (hora, esperado) => expect(lunes(hora)).toBe(esperado));

  it('el fin de semana no cuenta como jornada', () => {
    expect(sabado(10)).toBe('fuera');
    expect(sabado(23)).toBe('noche');
  });

  it('una jornada que empieza de madrugada sí cuenta como jornada', () => {
    const madrugador = persona('m', 'America/Bogota', 5, 13);
    expect(estadoEn(madrugador, { fecha: LUNES, minutos: 330, diaSemana: 1 })).toBe('laboral');
  });
});

describe('evaluarAsistencia', () => {
  it('suma puntos solo por la parte que se sale de la jornada', () => {
    const inicio = instanteDesdeLocal(LUNES, 16 * 60 + 30, bogota.zona);
    expect(evaluarAsistencia(bogota, inicio, 60)).toMatchObject({ puntos: 2, estado: 'borde' });
    expect(evaluarAsistencia(bogota, inicio, 30)).toMatchObject({ puntos: 0, estado: 'laboral' });
  });
});

describe('horariosDelDia', () => {
  it('ofrece un inicio cada media hora', () => {
    expect(horariosDelDia([bogota], LUNES, 60)).toHaveLength(48);
  });

  it('respeta los días de 23 y 25 horas de quien organiza', () => {
    const ny = persona('ny', 'America/New_York');
    expect(horariosDelDia([ny], '2027-03-14', 60)).toHaveLength(46);
    expect(horariosDelDia([ny], '2027-11-07', 60)).toHaveLength(50);
  });

  it('sin participantes no hay horarios', () => {
    expect(horariosDelDia([], LUNES, 60)).toEqual([]);
  });
});

describe('mejoresHorarios', () => {
  it('encuentra el cruce de jornadas entre Bogotá y Madrid', () => {
    // 9:00 en Bogotá son las 15:00 en Madrid: solo caben dos horas en común.
    const mejores = mejoresHorarios(horariosDelDia([bogota, madrid], LUNES, 60), 60, 2);
    expect(mejores.map((h) => h.asistencias[0]!.local.minutos)).toEqual([540, 600]);
    expect(mejores.map((h) => h.total)).toEqual([0, 0]);
  });

  it('no sugiere horarios que se cruzan', () => {
    const [a, b, c] = mejoresHorarios(horariosDelDia([bogota], LUNES, 90), 90);
    expect(b!.instante - a!.instante).toBeGreaterThanOrEqual(90 * 60_000);
    expect(c!.instante - b!.instante).toBeGreaterThanOrEqual(90 * 60_000);
  });

  it('protege primero a la persona más afectada', () => {
    const horarios = horariosDelDia([bogota, madrid, sidney], LUNES, 60);
    const [mejor] = mejoresHorarios(horarios, 60);
    expect(mejor!.peor).toBe(Math.min(...horarios.map((h) => h.peor)));
  });
});

describe('planificarSemanas', () => {
  it('la hora fija mantiene el reloj de quien organiza aunque cambie el de los demás', () => {
    const { semanas } = planificarSemanas([bogota, madrid], '2027-03-22', 60, 2, 'fija', 540);
    expect(semanas.map((s) => s.asistencias.map((a) => a.local.minutos))).toEqual([
      [540, 900],
      [540, 960],
    ]);
  });

  it('rotar reparte la carga mejor que una hora fija', () => {
    const equipo = [bogota, madrid, sidney];
    const [mejor] = mejoresHorarios(horariosDelDia(equipo, LUNES, 60), 60);
    const fija = planificarSemanas(equipo, LUNES, 60, 8, 'fija', mejor!.asistencias[0]!.local.minutos);
    const rotativa = planificarSemanas(equipo, LUNES, 60, 8, 'rotativa', 0);
    const maximo = (p: typeof fija) => Math.max(...Object.values(p.acumulado));
    expect(maximo(rotativa)).toBeLessThan(maximo(fija));
    expect(new Set(rotativa.semanas.map((s) => s.asistencias[0]!.local.minutos)).size).toBeGreaterThan(1);
  });

  it('no rota si hay un horario bueno para todos', () => {
    const plan = planificarSemanas([bogota, madrid], LUNES, 60, 4, 'rotativa', 0);
    expect(plan.acumulado).toEqual({ bogota: 0, madrid: 0 });
    expect(new Set(plan.semanas.map((s) => s.asistencias[0]!.local.minutos))).toEqual(new Set([540]));
  });

  it('el acumulado es la suma de las semanas', () => {
    const plan = planificarSemanas([bogota, sidney], LUNES, 45, 6, 'rotativa', 0);
    const suma = plan.semanas.reduce((t, s) => t + s.asistencias[1]!.puntos, 0);
    expect(plan.acumulado.sidney).toBe(suma);
  });
});

describe('cambiosDeHora', () => {
  it('avisa la primera reunión después del cambio y a quién le toca', () => {
    const { semanas } = planificarSemanas([bogota, madrid], '2027-03-15', 60, 4, 'fija', 540);
    expect(cambiosDeHora(semanas)).toEqual([
      { participante: madrid, fecha: '2027-03-29', antes: 60, despues: 120 },
    ]);
  });

  it('no avisa nada si nadie cambia de hora', () => {
    const { semanas } = planificarSemanas([bogota], LUNES, 60, 26, 'fija', 540);
    expect(cambiosDeHora(semanas)).toEqual([]);
  });
});

describe('validarParticipante', () => {
  it('acepta datos completos y explica cada error', () => {
    expect(validarParticipante(bogota)).toEqual([]);
    expect(validarParticipante({ ...bogota, nombre: ' ' })).toEqual(['Escribe un nombre.']);
    expect(validarParticipante({ ...bogota, inicio: NaN })).toEqual(['Completa la jornada.']);
    expect(validarParticipante({ ...bogota, fin: 540 })).toEqual([
      'La jornada debe terminar después de empezar.',
    ]);
  });
});
