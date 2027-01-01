/**
 * Los instantes se guardan en milisegundos UTC y se muestran siempre en hora de Colombia,
 * aunque el celular esté en otra zona: es la hora que usa la nómina.
 */
export type Instante = number;
/** AAAA-MM-DD */
export type Fecha = string;

export const MINUTO = 60_000;
export const HORA = 60 * MINUTO;
export const DIA = 24 * HORA;
/** Colombia no tiene horario de verano. */
const DESFASE = -5 * HORA;

/** AAAA-MM-DDTHH:mm, el formato de `datetime-local` y de la API de pagos. */
export function aLocal(instante: Instante): string {
  return new Date(instante + DESFASE).toISOString().slice(0, 16);
}

export function deLocal(texto: string): Instante | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(texto)) return null;
  const instante = Date.parse(`${texto}:00Z`) - DESFASE;
  // Date.parse acepta el 30 de febrero y lo corre a marzo.
  return !Number.isNaN(instante) && aLocal(instante) === texto ? instante : null;
}

export const fechaDe = (instante: Instante): Fecha => aLocal(instante).slice(0, 10);
export const horaDe = (instante: Instante): string => aLocal(instante).slice(11);

/** Primer instante del día, o null si la fecha no existe. */
export const inicioDelDia = (fecha: Fecha): Instante | null => deLocal(`${fecha}T00:00`);

export const alMinuto = (instante: Instante): Instante => Math.floor(instante / MINUTO) * MINUTO;

/** "1 h 25 min" */
export function duracion(ms: number): string {
  const minutos = Math.round(ms / MINUTO);
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** "01:25:09" */
export function cronometro(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
}

const FORMATO_DIA = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

/** "vie 1 ene 2027" */
export function diaLegible(fecha: Fecha): string {
  const partes = FORMATO_DIA.formatToParts(new Date(`${fecha}T00:00:00Z`));
  const parte = (tipo: string) => partes.find((p) => p.type === tipo)!.value.replace('.', '');
  return `${parte('weekday')} ${parte('day')} ${parte('month')} ${parte('year')}`;
}
