import { diasEntre, Fecha, sumarDias } from './fechas';
import { cobertura, Intento, nivel, proximoRepaso } from './progreso';
import { Tarjeta, TemaId } from './tarjeta';

export type Historial = Readonly<Record<string, readonly Intento[]>>;

/** Preguntas nuevas por día cuando no hay prisa. */
export const NUEVAS_POR_DIA = 5;

export interface PlanDelDia {
  /** Preguntas conocidas que ya toca repasar. */
  repasos: Tarjeta[];
  /** Preguntas que se ven por primera vez. */
  nuevas: Tarjeta[];
  /** Falladas hoy: vuelven al final hasta que salgan. */
  reintentos: Tarjeta[];
  /** Todo lo anterior en el orden en que se pregunta. */
  cola: Tarjeta[];
  /** Fecha del siguiente repaso ya programado y cuántas preguntas trae. */
  siguiente: { fecha: Fecha; cantidad: number } | null;
}

export function planDelDia(
  tarjetas: readonly Tarjeta[],
  historial: Historial,
  entrevista: Fecha | null,
  hoy: Fecha,
): PlanDelDia {
  const de = (t: Tarjeta) => historial[t.id] ?? [];
  const intentosHoy = (t: Tarjeta) => de(t).filter((i) => i.fecha === hoy).length;

  const sinVer = tarjetas.filter((t) => de(t).length === 0);
  const vistas = tarjetas
    .filter((t) => de(t).length > 0)
    .map((tarjeta) => ({
      tarjeta,
      nivel: nivel(de(tarjeta)),
      fecha: proximoRepaso(tarjeta.id, de(tarjeta), entrevista, hoy)!,
    }));

  const pendientes = vistas.filter((v) => v.fecha <= hoy);
  const repasos = pendientes
    .filter((v) => intentosHoy(v.tarjeta) === 0)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.nivel - b.nivel)
    .map((v) => v.tarjeta);
  const reintentos = pendientes
    .map((v) => v.tarjeta)
    .filter((t) => intentosHoy(t) > 0)
    .sort((a, b) => intentosHoy(a) - intentosHoy(b));

  const estrenadasHoy = tarjetas.filter((t) => de(t)[0]?.fecha === hoy).length;
  const cupo = nuevasParaHoy(sinVer.length, estrenadasHoy, entrevista, hoy);
  // Se intercala todo y luego se filtra: si se intercalara solo lo que falta por ver,
  // cada respuesta reiniciaría los turnos y saldrían varias seguidas del primer tema.
  const nuevas = intercalarTemas(tarjetas)
    .filter((t) => sinVer.includes(t))
    .slice(0, cupo);

  const futuras = vistas.map((v) => v.fecha).filter((f) => f > hoy);
  const fecha = futuras.sort()[0];

  return {
    repasos,
    nuevas,
    reintentos,
    cola: [...repasos, ...nuevas, ...reintentos],
    siguiente: fecha ? { fecha, cantidad: futuras.filter((f) => f === fecha).length } : null,
  };
}

/** Reparte lo que falta por ver para terminar antes de la víspera, que queda para repasar. */
export function nuevasParaHoy(
  sinVer: number,
  estrenadasHoy: number,
  entrevista: Fecha | null,
  hoy: Fecha,
): number {
  let ritmo = NUEVAS_POR_DIA;
  if (entrevista === hoy) return 0;
  if (entrevista && entrevista > hoy) {
    const dias = Math.max(1, diasEntre(hoy, sumarDias(entrevista, -1)));
    ritmo = Math.max(ritmo, Math.ceil((sinVer + estrenadasHoy) / dias));
  }
  return Math.min(sinVer, Math.max(0, ritmo - estrenadasHoy));
}

/** Una de cada tema por turnos, para no estudiar un solo tema por día. */
export function intercalarTemas(tarjetas: readonly Tarjeta[]): Tarjeta[] {
  const grupos = new Map<TemaId, Tarjeta[]>();
  for (const t of tarjetas) grupos.set(t.tema, [...(grupos.get(t.tema) ?? []), t]);
  const listas = [...grupos.values()];
  const vueltas = Math.max(0, ...listas.map((l) => l.length));
  return Array.from({ length: vueltas }, (_, i) => listas.flatMap((l) => l[i] ?? [])).flat();
}

export interface AvanceTema {
  tema: TemaId;
  total: number;
  vistas: number;
  /** Promedio de puntos clave cubiertos en el último intento; lo no visto cuenta como 0. */
  porcentaje: number;
}

export function avancePorTema(tarjetas: readonly Tarjeta[], historial: Historial): AvanceTema[] {
  const temas = [...new Set(tarjetas.map((t) => t.tema))];
  return temas.map((tema) => {
    const propias = tarjetas.filter((t) => t.tema === tema);
    const ultimos = propias.flatMap((t) => historial[t.id]?.at(-1) ?? []);
    const cubierto = ultimos.reduce((total, i) => total + cobertura(i), 0);
    return {
      tema,
      total: propias.length,
      vistas: ultimos.length,
      porcentaje: Math.round((cubierto / propias.length) * 100),
    };
  });
}

export interface PuntosDebiles {
  tarjeta: Tarjeta;
  puntos: string[];
}

/** Lo que faltó en el último intento de cada pregunta, con lo peor primero. */
export function puntosDebiles(tarjetas: readonly Tarjeta[], historial: Historial): PuntosDebiles[] {
  return tarjetas
    .flatMap((tarjeta) => {
      const ultimo = historial[tarjeta.id]?.at(-1);
      // Un punto editado o borrado después del intento ya no se muestra.
      const puntos = ultimo?.omitidos.filter((p) => tarjeta.puntos.includes(p)) ?? [];
      return ultimo && puntos.length ? [{ tarjeta, puntos, parte: cobertura(ultimo) }] : [];
    })
    .sort((a, b) => a.parte - b.parte)
    .map(({ tarjeta, puntos }) => ({ tarjeta, puntos }));
}
