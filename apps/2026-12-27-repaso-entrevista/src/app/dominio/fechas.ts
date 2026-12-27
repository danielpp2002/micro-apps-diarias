/** Fecha de calendario sin hora, en formato AAAA-MM-DD. */
export type Fecha = string;

const MS_POR_DIA = 86_400_000;

function numeroDeDia(fecha: Fecha): number {
  return Date.parse(`${fecha}T00:00:00Z`) / MS_POR_DIA;
}

export function esFecha(valor: unknown): valor is Fecha {
  if (typeof valor !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const ms = Date.parse(`${valor}T00:00:00Z`);
  // Date.parse acepta el 30 de febrero y lo corre a marzo; por eso se compara de vuelta.
  return !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(valor);
}

export function sumarDias(fecha: Fecha, dias: number): Fecha {
  return new Date((numeroDeDia(fecha) + dias) * MS_POR_DIA).toISOString().slice(0, 10);
}

/** Días de calendario desde `desde` hasta `hasta`; negativo si `hasta` es anterior. */
export function diasEntre(desde: Fecha, hasta: Fecha): number {
  return numeroDeDia(hasta) - numeroDeDia(desde);
}

/** Fecha local del dispositivo, no la de UTC: a las 8 p. m. en Bogotá aún es hoy. */
export function fechaLocal(momento: Date): Fecha {
  const mes = String(momento.getMonth() + 1).padStart(2, '0');
  const dia = String(momento.getDate()).padStart(2, '0');
  return `${momento.getFullYear()}-${mes}-${dia}`;
}

const FORMATO = new Intl.DateTimeFormat('es-CO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
});

export function fechaEnTexto(fecha: Fecha, hoy: Fecha): string {
  const dias = diasEntre(hoy, fecha);
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'mañana';
  return `el ${FORMATO.format(new Date(`${fecha}T00:00:00Z`))}`;
}
