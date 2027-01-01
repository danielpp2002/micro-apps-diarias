import { alMinuto, DIA, Instante, MINUTO } from './tiempo';

export const RESULTADOS = [
  { id: 'resuelta', nombre: 'Quedó resuelta' },
  { id: 'pendiente', nombre: 'Queda pendiente' },
  { id: 'falsa-alarma', nombre: 'Falsa alarma' },
] as const;
export type Resultado = (typeof RESULTADOS)[number]['id'];

/** Lo que se anota. Todo puede quedar vacío: a las 3 de la mañana importa atender, no escribir. */
export interface Apuntes {
  servicio: string;
  motivo: string;
  nota: string;
  resultado: Resultado | null;
}

export interface EnCurso extends Apuntes {
  inicio: Instante;
}

export interface Atencion extends EnCurso {
  id: string;
  fin: Instante;
}

export const SIN_APUNTES: Apuntes = { servicio: '', motivo: '', nota: '', resultado: null };

type Tramo = Pick<Atencion, 'inicio' | 'fin'>;

export const estaCompleta = (a: Apuntes): boolean => !!(a.servicio && a.motivo && a.resultado);

export const nombreResultado = (r: Resultado | null): string =>
  RESULTADOS.find((x) => x.id === r)?.nombre ?? 'Sin resultado';

export const seCruzan = (a: Tramo, b: Tramo): boolean => a.inicio < b.fin && b.inicio < a.fin;

/**
 * Lleva el cronómetro a minutos completos. Dura al menos un minuto y no pisa la atención anterior:
 * dos llamadas dentro del mismo minuto quedarían cruzadas y la nómina las rechazaría.
 */
export function cerrarTramo(inicio: Instante, fin: Instante, anteriores: readonly Tramo[]): Tramo {
  let desde = alMinuto(inicio);
  for (const a of [...anteriores].sort((x, y) => x.inicio - y.inicio)) {
    if (a.inicio <= desde && desde < a.fin) desde = a.fin;
  }
  return { inicio: desde, fin: Math.max(alMinuto(fin), desde + MINUTO) };
}

/** Motivo por el que un tramo escrito a mano no sirve, o null si está bien. */
export function revisarTramo(
  inicio: Instante | null,
  fin: Instante | null,
  ahora: Instante,
  otras: readonly Tramo[],
  enCurso: EnCurso | null = null,
): string | null {
  if (inicio === null || fin === null) return 'Escribe la fecha y la hora de inicio y de fin.';
  if (fin <= inicio) return 'Debe terminar después de empezar.';
  if (fin - inicio > DIA) return 'Una atención no puede durar más de 24 horas.';
  // El cierre del cronómetro puede adelantarse uno o dos minutos al redondear.
  if (fin > ahora + 2 * MINUTO) return 'No puede terminar en el futuro.';
  if (otras.some((o) => seCruzan(o, { inicio, fin }))) return 'Se cruza con otra atención.';
  if (enCurso && fin > enCurso.inicio) return 'Se cruza con la atención en curso.';
  return null;
}
