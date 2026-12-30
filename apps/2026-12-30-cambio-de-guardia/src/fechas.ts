/** Fechas como texto AAAA-MM-DD: se comparan con < y > y no dependen de la zona del navegador. */
const DIA = 86_400_000;
const HORA = 3_600_000;
/** Colombia no tiene horario de verano. */
const DESFASE_COLOMBIA = 5 * HORA;

const aFecha = (instante: number) => new Date(instante).toISOString().slice(0, 10);

export function esFecha(valor: unknown): valor is string {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const instante = Date.parse(valor);
  return !Number.isNaN(instante) && aFecha(instante) === valor;
}

export const sumarDias = (fecha: string, dias: number) => aFecha(Date.parse(fecha) + dias * DIA);

export const diasEntre = (desde: string, hasta: string) =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA);

/** 1 = lunes, 7 = domingo. */
export const diaDeLaSemana = (fecha: string) => new Date(fecha).getUTCDay() || 7;

function milisegundos(hora: string): number {
  const [h = 0, m = 0] = hora.split(':').map(Number);
  return h * HORA + m * 60_000;
}

/** Instante en que empieza la guardia de esa fecha, a la hora de cambio en Colombia. */
export const inicioDeGuardia = (fecha: string, horaCambio: string) =>
  Date.parse(fecha) + milisegundos(horaCambio) + DESFASE_COLOMBIA;

/** Fecha de la guardia en curso: antes de la hora de cambio sigue la del día anterior. */
export const guardiaEnCurso = (ahora: number, horaCambio: string) =>
  aFecha(ahora - DESFASE_COLOMBIA - milisegundos(horaCambio));

const formato = (opciones: Intl.DateTimeFormatOptions) => {
  const f = new Intl.DateTimeFormat('es-CO', { ...opciones, timeZone: 'UTC' });
  return (fecha: string) => f.format(new Date(fecha)).replace(',', '');
};
export const fechaLarga = formato({ weekday: 'long', day: 'numeric', month: 'long' });
export const diaYMes = formato({ day: 'numeric', month: 'short' });
