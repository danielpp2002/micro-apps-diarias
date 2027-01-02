/**
 * Lo que vale la disponibilidad de cada guardia de la semana de Reyes, calculado a mano con las tarifas de la
 * pantalla: $3.000 la hora en día hábil, $4.000 el sábado y $5.000 en domingo o festivo.
 *
 * Cada guardia va de 08:00 a 08:00. No se paga la jornada de 08:00 a 17:00 de los días hábiles.
 */
const DISPONIBILIDAD: Record<string, number> = {
  '2027-01-08': 7 * 3000 + 8 * 4000, // viernes desde las 17:00 y madrugada del sábado
  '2027-01-09': 16 * 4000 + 8 * 5000, // sábado y madrugada del domingo
  '2027-01-10': 24 * 5000, // domingo y madrugada del lunes festivo
  '2027-01-11': 16 * 5000 + 8 * 3000, // lunes festivo y madrugada del martes
  '2027-01-12': 15 * 3000,
  '2027-01-13': 15 * 3000,
  '2027-01-14': 15 * 3000,
};

export const TOTAL_DE_LA_SEMANA = 516_000;

/** Quién tiene la guardia de cada fecha. */
export type Calendario = Record<string, string>;

export function disponibilidadDe(calendario: Calendario): Record<string, number> {
  const pagos: Record<string, number> = {};
  for (const [fecha, persona] of Object.entries(calendario)) {
    pagos[persona] = (pagos[persona] ?? 0) + DISPONIBILIDAD[fecha]!;
  }
  return pagos;
}
