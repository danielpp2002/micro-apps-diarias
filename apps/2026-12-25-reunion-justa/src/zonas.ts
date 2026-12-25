/** Conversión entre hora local e instante con la base de zonas horarias del navegador (Intl). */

export const MINUTO = 60_000;
const CUARTO_DE_HORA = 15 * MINUTO;
const DIA = 24 * 60 * MINUTO;

export const ZONAS: { zona: string; ciudad: string }[] = [
  { zona: 'America/Bogota', ciudad: 'Bogotá' },
  { zona: 'America/Mexico_City', ciudad: 'Ciudad de México' },
  { zona: 'America/Lima', ciudad: 'Lima' },
  { zona: 'America/Santiago', ciudad: 'Santiago de Chile' },
  { zona: 'America/Argentina/Buenos_Aires', ciudad: 'Buenos Aires' },
  { zona: 'America/Sao_Paulo', ciudad: 'São Paulo' },
  { zona: 'America/New_York', ciudad: 'Nueva York' },
  { zona: 'America/Chicago', ciudad: 'Chicago' },
  { zona: 'America/Denver', ciudad: 'Denver' },
  { zona: 'America/Los_Angeles', ciudad: 'Los Ángeles' },
  { zona: 'Europe/London', ciudad: 'Londres' },
  { zona: 'Europe/Madrid', ciudad: 'Madrid' },
  { zona: 'Europe/Berlin', ciudad: 'Berlín' },
  { zona: 'Europe/Warsaw', ciudad: 'Varsovia' },
  { zona: 'Africa/Johannesburg', ciudad: 'Johannesburgo' },
  { zona: 'Asia/Dubai', ciudad: 'Dubái' },
  { zona: 'Asia/Kolkata', ciudad: 'Bengaluru' },
  { zona: 'Asia/Manila', ciudad: 'Manila' },
  { zona: 'Asia/Singapore', ciudad: 'Singapur' },
  { zona: 'Asia/Tokyo', ciudad: 'Tokio' },
  { zona: 'Australia/Sydney', ciudad: 'Sídney' },
  { zona: 'Pacific/Auckland', ciudad: 'Auckland' },
];

export function nombreCiudad(zona: string): string {
  return ZONAS.find((z) => z.zona === zona)?.ciudad ?? zona;
}

const formateadores = new Map<string, Intl.DateTimeFormat>();
const desfases = new Map<string, number>();

function formateador(zona: string): Intl.DateTimeFormat {
  let f = formateadores.get(zona);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zona,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formateadores.set(zona, f);
  }
  return f;
}

/** Minutos que hay que sumarle a UTC para obtener la hora local en ese instante. */
export function desfaseMinutos(instante: number, zona: string): number {
  // Los cambios de hora actuales caen en múltiplos de 15 minutos, así que el desfase se guarda por cuarto.
  const cuarto = Math.floor(instante / CUARTO_DE_HORA) * CUARTO_DE_HORA;
  const clave = `${zona}|${cuarto}`;
  const guardado = desfases.get(clave);
  if (guardado !== undefined) return guardado;

  const p: Record<string, number> = {};
  for (const { type, value } of formateador(zona).formatToParts(cuarto)) p[type] = Number(value);
  const local = Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!, p.second!);
  const desfase = (local - cuarto) / MINUTO;
  desfases.set(clave, desfase);
  return desfase;
}

export interface HoraLocal {
  /** AAAA-MM-DD */
  fecha: string;
  /** Minutos desde la medianoche local. */
  minutos: number;
  /** 0 = domingo … 6 = sábado. */
  diaSemana: number;
}

export function horaLocal(instante: number, zona: string): HoraLocal {
  const local = new Date(instante + desfaseMinutos(instante, zona) * MINUTO);
  return {
    fecha: local.toISOString().slice(0, 10),
    minutos: local.getUTCHours() * 60 + local.getUTCMinutes(),
    diaSemana: local.getUTCDay(),
  };
}

/**
 * Instante que corresponde a una hora de reloj en una zona.
 * Si la hora ocurre dos veces (se atrasa el reloj) devuelve la primera;
 * si no existe (se adelanta el reloj) la corre hacia adelante lo que dura el salto.
 */
export function instanteDesdeLocal(fecha: string, minutos: number, zona: string): number {
  const comoUtc = Date.parse(`${fecha}T00:00:00Z`) + minutos * MINUTO;
  const antes = desfaseMinutos(comoUtc - DIA, zona);
  const despues = desfaseMinutos(comoUtc + DIA, zona);
  const conAntes = comoUtc - antes * MINUTO;
  const conDespues = comoUtc - despues * MINUTO;
  if (desfaseMinutos(conAntes, zona) === antes) return conAntes;
  if (desfaseMinutos(conDespues, zona) === despues) return conDespues;
  return conAntes;
}

export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * DIA).toISOString().slice(0, 10);
}

export function formatoHora(minutos: number): string {
  const h = String(Math.floor(minutos / 60)).padStart(2, '0');
  return `${h}:${String(minutos % 60).padStart(2, '0')}`;
}

export function formatoDesfase(minutos: number): string {
  const abs = Math.abs(minutos);
  const resto = abs % 60;
  return `UTC${minutos < 0 ? '−' : '+'}${Math.floor(abs / 60)}${resto ? `:${String(resto).padStart(2, '0')}` : ''}`;
}

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function formatoFecha(fecha: string): string {
  const d = new Date(`${fecha}T00:00:00Z`);
  return `${DIAS[d.getUTCDay()]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}
