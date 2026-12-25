import {
  MINUTO,
  desfaseMinutos,
  horaLocal,
  instanteDesdeLocal,
  sumarDias,
  type HoraLocal,
} from './zonas';

export interface Participante {
  id: string;
  nombre: string;
  zona: string;
  /** Jornada en minutos desde la medianoche local. */
  inicio: number;
  fin: number;
}

export type Estado = 'laboral' | 'borde' | 'fuera' | 'noche';

/** Puntos de molestia por cada cuarto de hora de reunión. */
export const PESOS: Record<Estado, number> = { laboral: 0, borde: 1, fuera: 2, noche: 4 };
export const NOMBRES_ESTADO: Record<Estado, string> = {
  laboral: 'en jornada',
  borde: 'cerca de la jornada',
  fuera: 'tiempo libre',
  noche: 'hora de dormir',
};

export const MAX_PARTICIPANTES = 8;
export const DURACIONES = [15, 30, 45, 60, 90, 120];
const PASO_HORARIOS = 30;
const CUARTO = 15;
const MARGEN_BORDE = 120;
const DESPERTAR = 7 * 60;
const DORMIR = 22 * 60;

export function estadoEn(p: Participante, { minutos, diaSemana }: HoraLocal): Estado {
  const finDeSemana = diaSemana === 0 || diaSemana === 6;
  if (!finDeSemana && minutos >= p.inicio && minutos < p.fin) return 'laboral';
  if (minutos < DESPERTAR || minutos >= DORMIR) return 'noche';
  if (!finDeSemana && minutos >= p.inicio - MARGEN_BORDE && minutos < p.fin + MARGEN_BORDE) return 'borde';
  return 'fuera';
}

export interface Asistencia {
  participante: Participante;
  local: HoraLocal;
  desfase: number;
  /** El peor estado por el que pasa durante la reunión. */
  estado: Estado;
  puntos: number;
}

export function evaluarAsistencia(p: Participante, instante: number, duracion: number): Asistencia {
  let estado: Estado = 'laboral';
  let puntos = 0;
  for (let m = 0; m < duracion; m += CUARTO) {
    const actual = estadoEn(p, horaLocal(instante + m * MINUTO, p.zona));
    puntos += PESOS[actual];
    if (PESOS[actual] > PESOS[estado]) estado = actual;
  }
  return {
    participante: p,
    local: horaLocal(instante, p.zona),
    desfase: desfaseMinutos(instante, p.zona),
    estado,
    puntos,
  };
}

export interface Horario {
  instante: number;
  asistencias: Asistencia[];
  total: number;
  /** Puntos de la persona a la que peor le queda. */
  peor: number;
}

export function evaluarHorario(
  participantes: Participante[],
  instante: number,
  duracion: number,
): Horario {
  const asistencias = participantes.map((p) => evaluarAsistencia(p, instante, duracion));
  const puntos = asistencias.map((a) => a.puntos);
  return {
    instante,
    asistencias,
    total: puntos.reduce((a, b) => a + b, 0),
    peor: Math.max(0, ...puntos),
  };
}

/** Todos los inicios posibles (cada media hora) del día local de quien organiza. */
export function horariosDelDia(
  participantes: Participante[],
  fecha: string,
  duracion: number,
): Horario[] {
  const organiza = participantes[0];
  if (!organiza) return [];
  const desde = instanteDesdeLocal(fecha, 0, organiza.zona);
  const hasta = instanteDesdeLocal(sumarDias(fecha, 1), 0, organiza.zona);
  const horarios: Horario[] = [];
  for (let t = desde; t < hasta; t += PASO_HORARIOS * MINUTO) {
    horarios.push(evaluarHorario(participantes, t, duracion));
  }
  return horarios;
}

/** Primero cuida a la persona más afectada, luego al grupo y, si empatan, gana el más temprano. */
function compararHorarios(a: Horario, b: Horario): number {
  return a.peor - b.peor || a.total - b.total || a.instante - b.instante;
}

/** Las mejores opciones que no se cruzan entre sí, para no sugerir 8:00, 8:30 y 9:00. */
export function mejoresHorarios(horarios: Horario[], duracion: number, cantidad = 3): Horario[] {
  const elegidos: Horario[] = [];
  for (const h of [...horarios].sort(compararHorarios)) {
    if (elegidos.length === cantidad) break;
    if (elegidos.every((e) => Math.abs(e.instante - h.instante) >= duracion * MINUTO)) elegidos.push(h);
  }
  return elegidos;
}

export type Modo = 'fija' | 'rotativa';

export interface PlanSemanal {
  semanas: Horario[];
  /** Puntos acumulados por id de participante. */
  acumulado: Record<string, number>;
}

/**
 * Serie semanal desde `fecha`. "fija" repite la hora de reloj de quien organiza;
 * "rotativa" elige cada semana el horario que deja más bajo el acumulado de quien más carga lleva.
 */
export function planificarSemanas(
  participantes: Participante[],
  fecha: string,
  duracion: number,
  semanas: number,
  modo: Modo,
  minutosFijos: number,
): PlanSemanal {
  const acumulado: Record<string, number> = Object.fromEntries(participantes.map((p) => [p.id, 0]));
  const elegidos: Horario[] = [];
  const organiza = participantes[0];
  if (!organiza) return { semanas: elegidos, acumulado };

  const cargaMaxima = (h: Horario) =>
    Math.max(...h.asistencias.map((a) => acumulado[a.participante.id]! + a.puntos));

  for (let s = 0; s < semanas; s += 1) {
    const dia = sumarDias(fecha, s * 7);
    const elegido =
      modo === 'fija'
        ? evaluarHorario(participantes, instanteDesdeLocal(dia, minutosFijos, organiza.zona), duracion)
        : horariosDelDia(participantes, dia, duracion).reduce((mejor, h) =>
            (cargaMaxima(h) - cargaMaxima(mejor) || compararHorarios(h, mejor)) < 0 ? h : mejor,
          );
    for (const a of elegido.asistencias) acumulado[a.participante.id]! += a.puntos;
    elegidos.push(elegido);
  }
  return { semanas: elegidos, acumulado };
}

export interface CambioDeHora {
  participante: Participante;
  /** Fecha local de la primera reunión con el nuevo desfase. */
  fecha: string;
  antes: number;
  despues: number;
}

/** Personas cuyo reloj cambia (horario de verano) entre una reunión y la siguiente. */
export function cambiosDeHora(semanas: Horario[]): CambioDeHora[] {
  return semanas.slice(1).flatMap((semana, i) =>
    semana.asistencias.flatMap((a, j) => {
      const antes = semanas[i]!.asistencias[j]!.desfase;
      return antes === a.desfase
        ? []
        : [{ participante: a.participante, fecha: a.local.fecha, antes, despues: a.desfase }];
    }),
  );
}

export function validarParticipante(p: Participante): string[] {
  const errores: string[] = [];
  if (!p.nombre.trim()) errores.push('Escribe un nombre.');
  if (!Number.isFinite(p.inicio) || !Number.isFinite(p.fin)) {
    errores.push('Completa la jornada.');
  } else if (p.fin <= p.inicio) {
    errores.push('La jornada debe terminar después de empezar.');
  }
  return errores;
}
