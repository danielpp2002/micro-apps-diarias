import { Atencion, nombreResultado } from './atencion';
import { DIA, diaLegible, duracion, Fecha, fechaDe, HORA, horaDe, inicioDelDia } from './tiempo';

export interface Periodo {
  desde: Fecha;
  hasta: Fecha;
}

export interface PorServicio {
  servicio: string;
  atenciones: number;
  tiempo: number;
  noches: number;
  falsasAlarmas: number;
}

export interface Resumen {
  atenciones: number;
  tiempo: number;
  noches: number;
  falsasAlarmas: number;
  servicios: PorServicio[];
}

export const SIN_SERVICIO = 'Sin servicio';

/** Horas de sueño, no la jornada nocturna legal: aquí se mide el cansancio, no el recargo. */
const INICIO_SUENO = 22 * HORA;
const DURACION_SUENO = 8 * HORA;

/** Atenciones que tocan el periodo, completas aunque lo crucen. Pago de guardias hace el corte. */
export function enPeriodo(atenciones: readonly Atencion[], { desde, hasta }: Periodo): Atencion[] {
  const inicio = inicioDelDia(desde);
  const ultimo = inicioDelDia(hasta);
  if (inicio === null || ultimo === null) return [];
  return atenciones
    .filter((a) => a.fin > inicio && a.inicio < ultimo + DIA)
    .sort((a, b) => a.inicio - b.inicio);
}

/** Noches (por la fecha en que empiezan) en las que la atención cayó entre las 22:00 y las 6:00. */
export function nochesDe({ inicio, fin }: Pick<Atencion, 'inicio' | 'fin'>): Fecha[] {
  const noches: Fecha[] = [];
  for (let dia = inicioDelDia(fechaDe(inicio))! - DIA; dia < fin; dia += DIA) {
    const duerme = dia + INICIO_SUENO;
    if (inicio < duerme + DURACION_SUENO && duerme < fin) noches.push(fechaDe(dia));
  }
  return noches;
}

export function resumir(atenciones: readonly Atencion[]): Resumen {
  const grupos = new Map<string, Atencion[]>();
  for (const a of atenciones) {
    const clave = claveServicio(a.servicio);
    grupos.set(clave, [...(grupos.get(clave) ?? []), a]);
  }
  const servicios = [...grupos.values()]
    .map((grupo) => ({ servicio: grupo[0].servicio || SIN_SERVICIO, ...cifras(grupo) }))
    .sort(
      (a, b) =>
        b.noches - a.noches || b.tiempo - a.tiempo || a.servicio.localeCompare(b.servicio, 'es'),
    );
  return { ...cifras(atenciones), servicios };
}

function cifras(atenciones: readonly Atencion[]): Omit<Resumen, 'servicios'> {
  return {
    atenciones: atenciones.length,
    tiempo: atenciones.reduce((suma, a) => suma + a.fin - a.inicio, 0),
    noches: new Set(atenciones.flatMap(nochesDe)).size,
    falsasAlarmas: atenciones.filter((a) => a.resultado === 'falsa-alarma').length,
  };
}

/** "Facturación", "facturacion" y " FACTURACIÓN " son el mismo servicio. */
function claveServicio(servicio: string): string {
  return servicio
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

export const plural = (n: number, uno: string, varios: string): string =>
  `${n} ${n === 1 ? uno : varios}`;

/** Texto en Markdown para quien recibe la guardia: primero lo que le toca continuar. */
export function notaDeEntrega(
  persona: string,
  periodo: Periodo,
  atenciones: readonly Atencion[],
): string {
  const r = resumir(atenciones);
  const lineas = [
    `## Entrega de guardia${persona ? `: ${persona}` : ''}`,
    '',
    `${diaLegible(periodo.desde)} a ${diaLegible(periodo.hasta)}`,
  ];
  if (atenciones.length === 0) return [...lineas, '', 'Sin atenciones.'].join('\n');

  lineas.push(
    [
      plural(r.atenciones, 'atención', 'atenciones'),
      duracion(r.tiempo),
      plural(r.noches, 'noche interrumpida', 'noches interrumpidas'),
    ].join(' · '),
  );
  const pendientes = atenciones.filter((a) => a.resultado === 'pendiente');
  const demas = atenciones.filter((a) => a.resultado !== 'pendiente');
  if (pendientes.length > 0) {
    lineas.push('', '### Queda pendiente', '', ...pendientes.map((a) => `- [ ] ${linea(a)}`));
  }
  if (demas.length > 0) {
    lineas.push(
      '',
      '### Lo demás',
      '',
      ...demas.map((a) => `- ${linea(a)} (${nombreResultado(a.resultado).toLowerCase()})`),
    );
  }
  const ruidosos = r.servicios.filter((s) => s.falsasAlarmas > 0);
  if (ruidosos.length > 0) {
    lineas.push(
      '',
      '### Alertas por ajustar',
      '',
      ...ruidosos.map(
        (s) =>
          `- ${s.servicio}: ${plural(s.falsasAlarmas, 'falsa alarma', 'falsas alarmas')} de ${plural(s.atenciones, 'atención', 'atenciones')}`,
      ),
    );
  }
  return lineas.join('\n');
}

function linea(a: Atencion): string {
  const que = [a.servicio, a.motivo].filter(Boolean).join(': ') || 'Sin detalles';
  const nota = a.nota ? `. ${a.nota}` : '';
  const texto = `${que}${nota}`.replace(/\s+/g, ' ');
  return `${diaLegible(fechaDe(a.inicio))}, ${horaDe(a.inicio)}, ${duracion(a.fin - a.inicio)}. ${texto}`;
}
