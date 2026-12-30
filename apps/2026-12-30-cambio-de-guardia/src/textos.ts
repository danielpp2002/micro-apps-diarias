import { diaYMes, fechaLarga } from './fechas';
import { redondear, type Cambio } from './guardias';

const numero = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2, signDisplay: 'exceptZero' });
export const textoSaldo = (saldo: number) => numero.format(redondear(saldo));
export const textoPuntos = (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

export function describir({ fecha, cede, recibe, aCambioDe }: Cambio): string {
  const toma = `${recibe} toma la guardia del ${fechaLarga(fecha)}`;
  if (cede === null) return `${toma}, que estaba sin cubrir.`;
  return aCambioDe === null
    ? `${toma} en lugar de ${cede}.`
    : `${toma} y ${cede} la del ${fechaLarga(aCambioDe)}.`;
}

/** Mensaje listo para pegar en el chat del equipo. */
export function mensaje(equipo: string, horaCambio: string, cambios: Cambio[]): string {
  return [
    `Cambios de guardia de ${equipo}:`,
    ...cambios.map((c) => `- ${describir(c)}`),
    `Cada guardia empieza a las ${horaCambio.slice(0, 5)} y dura 24 horas.`,
  ].join('\n');
}

export const nombreArchivo = (persona: string, inicio: string, fin: string) =>
  `guardias ${persona || 'equipo'} ${diaYMes(inicio)} a ${diaYMes(fin)}.ics`.replace(/[^\p{L}\p{N}.]+/gu, '-').toLowerCase();
