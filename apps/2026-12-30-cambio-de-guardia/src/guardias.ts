import { diasEntre, esFecha, sumarDias } from './fechas';

export interface Ausencia {
  desde: string;
  hasta: string;
  motivo: string;
}

export interface Persona {
  nombre: string;
  ausencias: Ausencia[];
  /** Puntos que hizo de más (positivo) o de menos en el plan anterior. */
  saldoPrevio: number;
  ultimaGuardia: string | null;
}

/** Lo que recibe la API de turnos de soporte. */
export interface Solicitud {
  equipo: string;
  inicio: string;
  fin: string;
  horaCambio: string;
  descansoDias: number;
  personas: Persona[];
}

/** Una guardia tal como la devuelve la API. Sin persona, el día quedó sin cubrir. */
export interface Guardia {
  fecha: string;
  tipo: 'HABIL' | 'SABADO' | 'DOMINGO_FESTIVO';
  festivo: string | null;
  puntos: number;
  persona: string | null;
}

/** `recibe` toma la guardia de `fecha`. Si hay `aCambioDe`, `cede` toma la que `recibe` tenía ese día. */
export interface Cambio {
  fecha: string;
  cede: string | null;
  recibe: string;
  aCambioDe: string | null;
}

export interface Resumen {
  persona: string;
  guardias: number;
  puntos: number;
  cuota: number;
  saldo: number;
  ultimaGuardia: string | null;
}

export interface Opcion {
  cambio: Cambio;
  /** Reglas que rompería. Vacío si se puede hacer. */
  impedimentos: string[];
  /** Cuánto sube (peor) o baja (mejor) el desequilibrio del equipo. */
  efecto: number;
  /** Saldos de las personas del cambio después de hacerlo. */
  saldos: { persona: string; saldo: number }[];
}

export const redondear = (n: number) => Math.round(n * 100) / 100 || 0;

export function aplicar(guardias: Guardia[], cambio: Cambio): Guardia[] {
  const persona = (fecha: string) => {
    const guardia = guardias.find((g) => g.fecha === fecha);
    if (!guardia) throw new Error(`No hay guardia el ${fecha}`);
    return guardia.persona;
  };
  if (persona(cambio.fecha) !== cambio.cede || cambio.cede === cambio.recibe) {
    throw new Error('El cambio no corresponde a este plan');
  }
  if (cambio.aCambioDe !== null && (cambio.cede === null || persona(cambio.aCambioDe) !== cambio.recibe)) {
    throw new Error('El cambio no corresponde a este plan');
  }
  return guardias.map((g) =>
    g.fecha === cambio.fecha ? { ...g, persona: cambio.recibe }
    : g.fecha === cambio.aCambioDe ? { ...g, persona: cambio.cede }
    : g,
  );
}

/** Mismas cuentas que la API: la cuota es proporcional a los días sin ausencia de cada persona. */
export function resumir(solicitud: Solicitud, guardias: Guardia[]): Resumen[] {
  const total = guardias.reduce((suma, g) => suma + (g.persona === null ? 0 : g.puntos), 0);
  const pesos = solicitud.personas.map((p) => guardias.filter((g) => !ausencia(p, g.fecha)).length);
  const pesoTotal = pesos.reduce((a, b) => a + b, 0);
  return solicitud.personas.map((p, i) => {
    const suyas = guardias.filter((g) => g.persona === p.nombre);
    const puntos = suyas.reduce((suma, g) => suma + g.puntos, 0);
    const cuota = pesoTotal === 0 ? 0 : (total * pesos[i]!) / pesoTotal;
    return {
      persona: p.nombre,
      guardias: suyas.length,
      puntos,
      cuota,
      saldo: p.saldoPrevio + puntos - cuota,
      ultimaGuardia: suyas.at(-1)?.fecha ?? p.ultimaGuardia,
    };
  });
}

const desequilibrio = (resumen: Resumen[]) => resumen.reduce((suma, r) => suma + r.saldo ** 2, 0);

function ausencia(persona: Persona, fecha: string): Ausencia | undefined {
  return persona.ausencias.find((a) => a.desde <= fecha && fecha <= a.hasta);
}

/** Por qué `nombre` no puede tener la guardia de `fecha`, con el resto de guardias ya cambiadas. */
function impedimento(solicitud: Solicitud, guardias: Guardia[], nombre: string, fecha: string): string | null {
  const persona = solicitud.personas.find((p) => p.nombre === nombre);
  if (!persona) return `${nombre} no está en el equipo`;
  const falta = ausencia(persona, fecha);
  if (falta) return `${nombre} no está ese día (${falta.motivo})`;
  const suyas = guardias.filter((g) => g.persona === nombre && g.fecha !== fecha).map((g) => g.fecha);
  if (persona.ultimaGuardia) suyas.push(persona.ultimaGuardia);
  const cercana = suyas.find((f) => Math.abs(diasEntre(f, fecha)) <= solicitud.descansoDias);
  return cercana ? `${nombre} quedaría sin descanso por otra guardia cercana` : null;
}

/**
 * Todas las formas de cambiar la guardia de `fecha`, primero las posibles y, entre ellas, las que dejan
 * al equipo más equilibrado. Una guardia que ya pasó solo se cambia por otra que ya pasó.
 */
export function opciones(solicitud: Solicitud, guardias: Guardia[], fecha: string, enCurso: string): Opcion[] {
  const cede = guardias.find((g) => g.fecha === fecha)?.persona ?? null;
  const antes = desequilibrio(resumir(solicitud, guardias));
  const yaPaso = fecha < enCurso;

  const candidatos = solicitud.personas
    .filter((p) => p.nombre !== cede)
    .flatMap(({ nombre }): Cambio[] => {
      const base = { fecha, cede, recibe: nombre };
      const devueltas = cede === null ? [] : guardias.filter((g) => g.persona === nombre && g.fecha < enCurso === yaPaso);
      return [{ ...base, aCambioDe: null }, ...devueltas.map((g) => ({ ...base, aCambioDe: g.fecha }))];
    });

  return candidatos
    .map((cambio): Opcion => {
      const despues = aplicar(guardias, cambio);
      const resumen = resumir(solicitud, despues);
      return {
        cambio,
        impedimentos: [
          impedimento(solicitud, despues, cambio.recibe, fecha),
          cambio.aCambioDe && impedimento(solicitud, despues, cede!, cambio.aCambioDe),
        ].filter((i): i is string => Boolean(i)),
        efecto: redondear(desequilibrio(resumen) - antes),
        saldos: resumen
          .filter((r) => r.persona === cede || r.persona === cambio.recibe)
          .map((r) => ({ persona: r.persona, saldo: r.saldo })),
      };
    })
    .sort((a, b) => a.impedimentos.length - b.impedimentos.length || a.efecto - b.efecto || lejania(a) - lejania(b));
}

const lejania = ({ cambio }: Opcion) =>
  cambio.aCambioDe === null ? 0 : Math.abs(diasEntre(cambio.fecha, cambio.aCambioDe));

/** Solicitud del plan que sigue: misma duración, con los saldos y el descanso que dejaron los cambios. */
export function siguientePlan(solicitud: Solicitud, guardias: Guardia[]): Solicitud {
  const inicio = sumarDias(solicitud.fin, 1);
  const resumen = resumir(solicitud, guardias);
  return {
    ...solicitud,
    inicio,
    fin: sumarDias(inicio, diasEntre(solicitud.inicio, solicitud.fin)),
    personas: solicitud.personas.map((p, i) => ({
      ...p,
      ausencias: p.ausencias.filter((a) => a.hasta >= inicio),
      saldoPrevio: redondear(resumen[i]!.saldo),
      ultimaGuardia: resumen[i]!.ultimaGuardia,
    })),
  };
}

const esObjeto = (dato: unknown): dato is Record<string, unknown> => typeof dato === 'object' && dato !== null;

export function esSolicitud(dato: unknown): dato is Solicitud {
  return (
    esObjeto(dato) &&
    typeof dato.equipo === 'string' &&
    esFecha(dato.inicio) &&
    esFecha(dato.fin) &&
    typeof dato.horaCambio === 'string' &&
    /^\d{2}:\d{2}/.test(dato.horaCambio) &&
    typeof dato.descansoDias === 'number' &&
    Array.isArray(dato.personas) &&
    dato.personas.length > 0 &&
    dato.personas.every(
      (p) =>
        esObjeto(p) &&
        typeof p.nombre === 'string' &&
        typeof p.saldoPrevio === 'number' &&
        (p.ultimaGuardia === null || esFecha(p.ultimaGuardia)) &&
        Array.isArray(p.ausencias) &&
        p.ausencias.every((a) => esObjeto(a) && esFecha(a.desde) && esFecha(a.hasta) && typeof a.motivo === 'string'),
    )
  );
}

export function sonGuardias(dato: unknown): dato is Guardia[] {
  return (
    Array.isArray(dato) &&
    dato.length > 0 &&
    dato.every(
      (g) =>
        esObjeto(g) &&
        esFecha(g.fecha) &&
        ['HABIL', 'SABADO', 'DOMINGO_FESTIVO'].includes(String(g.tipo)) &&
        typeof g.puntos === 'number' &&
        (g.festivo === null || typeof g.festivo === 'string') &&
        (g.persona === null || typeof g.persona === 'string'),
    )
  );
}
