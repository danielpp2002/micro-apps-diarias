import { diasEntre, Fecha, sumarDias } from './fechas';

/** Un intento de responder una pregunta en voz alta. */
export interface Intento {
  fecha: Fecha;
  /** Cuántos puntos clave se mencionaron. */
  cubiertos: number;
  /** Texto de los puntos que faltaron. */
  omitidos: string[];
}

export type Resultado = 'dominada' | 'parcial' | 'fallida';

/** Días hasta el siguiente repaso según el nivel (1 a 5). */
export const INTERVALOS = [1, 3, 7, 14, 30] as const;
export const NIVEL_MAXIMO = INTERVALOS.length;

/** En estos últimos días antes de la entrevista se vuelve a ver cada pregunta. */
export const DIAS_DE_CIERRE = 3;

const PARA_DOMINAR = 0.75;
const PARA_APROBAR = 0.5;

export function cobertura(intento: Intento): number {
  const total = intento.cubiertos + intento.omitidos.length;
  return total === 0 ? 0 : intento.cubiertos / total;
}

export function resultado(intento: Intento): Resultado {
  const parte = cobertura(intento);
  if (parte >= PARA_DOMINAR) return 'dominada';
  return parte >= PARA_APROBAR ? 'parcial' : 'fallida';
}

/** El nivel no se guarda: se recalcula recorriendo los intentos en orden. */
export function nivel(intentos: readonly Intento[]): number {
  let actual = 0;
  intentos.forEach((intento, i) => {
    const mismoDia = i > 0 && intentos[i - 1].fecha === intento.fecha;
    switch (resultado(intento)) {
      case 'fallida':
        actual = 0;
        break;
      case 'dominada':
        // Repetir el mismo día es memoria inmediata, así que no sube de nivel otra vez.
        actual = mismoDia ? Math.max(actual, 1) : Math.min(actual + 1, NIVEL_MAXIMO);
        break;
      case 'parcial':
        actual = Math.max(actual, 1);
    }
  });
  return actual;
}

/**
 * Fecha en que toca volver a ver una pregunta, o null si nunca se ha respondido.
 * Si el intervalo normal cae después de la entrevista, el repaso se adelanta a los
 * días de cierre, repartido por pregunta para que no se junte todo en la víspera.
 */
export function proximoRepaso(
  tarjetaId: string,
  intentos: readonly Intento[],
  entrevista: Fecha | null,
  hoy: Fecha,
): Fecha | null {
  const ultimo = intentos.at(-1);
  if (!ultimo) return null;
  if (resultado(ultimo) === 'fallida') return ultimo.fecha;

  const normal = sumarDias(ultimo.fecha, INTERVALOS[nivel(intentos) - 1]);
  if (!entrevista || entrevista < hoy) return normal;

  const vispera = sumarDias(entrevista, -1);
  const vistaEnElCierre = diasEntre(ultimo.fecha, vispera) < DIAS_DE_CIERRE;
  if (normal <= vispera || vistaEnElCierre) return normal;
  return sumarDias(vispera, -(suma(tarjetaId) % DIAS_DE_CIERRE));
}

function suma(texto: string): number {
  return [...texto].reduce((total, letra) => total + letra.codePointAt(0)!, 0);
}
