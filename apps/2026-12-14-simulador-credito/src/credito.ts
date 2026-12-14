export type Modalidad = 'cuota-fija' | 'abono-constante';

export interface ParametrosCredito {
  /** Valor prestado en pesos. */
  monto: number;
  /** Tasa efectiva anual en porcentaje (por ejemplo 24.5). */
  tasaEA: number;
  /** Número de cuotas mensuales pactadas. */
  plazoMeses: number;
  modalidad: Modalidad;
  /** Pago adicional a capital que se hace cada mes (reduce el plazo). */
  abonoExtraMensual?: number;
}

export interface FilaAmortizacion {
  mes: number;
  saldoInicial: number;
  interes: number;
  abonoCapital: number;
  abonoExtra: number;
  cuota: number;
  saldoFinal: number;
}

export interface ResultadoSimulacion {
  tasaMensual: number;
  filas: FilaAmortizacion[];
  primeraCuota: number;
  totalIntereses: number;
  totalPagado: number;
  mesesReales: number;
}

const CENTAVO = 0.005;

/** Convierte una tasa efectiva anual (%) en tasa mensual vencida (fracción). */
export function tasaMensualDesdeEA(tasaEA: number): number {
  return Math.pow(1 + tasaEA / 100, 1 / 12) - 1;
}

/** Convierte una tasa mensual vencida (fracción) en efectiva anual (%). */
export function eaDesdeTasaMensual(tasaMensual: number): number {
  return (Math.pow(1 + tasaMensual, 12) - 1) * 100;
}

/** Cuota fija mensual (sistema francés) para un monto, tasa mensual y plazo. */
export function cuotaFija(monto: number, tasaMensual: number, plazoMeses: number): number {
  if (tasaMensual === 0) return monto / plazoMeses;
  const factor = Math.pow(1 + tasaMensual, plazoMeses);
  return (monto * tasaMensual * factor) / (factor - 1);
}

/** Devuelve la lista de errores de validación; vacía si los parámetros son válidos. */
export function validarParametros(p: ParametrosCredito): string[] {
  const errores: string[] = [];
  if (!Number.isFinite(p.monto) || p.monto <= 0) errores.push('El monto debe ser mayor que cero.');
  if (!Number.isFinite(p.tasaEA) || p.tasaEA < 0 || p.tasaEA > 200) {
    errores.push('La tasa efectiva anual debe estar entre 0 % y 200 %.');
  }
  if (!Number.isInteger(p.plazoMeses) || p.plazoMeses < 1 || p.plazoMeses > 480) {
    errores.push('El plazo debe ser un número entero de meses entre 1 y 480.');
  }
  const extra = p.abonoExtraMensual ?? 0;
  if (!Number.isFinite(extra) || extra < 0) errores.push('El abono extra no puede ser negativo.');
  return errores;
}

/** Genera la tabla de amortización completa y su resumen. */
export function simularCredito(p: ParametrosCredito): ResultadoSimulacion {
  const errores = validarParametros(p);
  if (errores.length > 0) throw new Error(errores.join(' '));

  const tasaMensual = tasaMensualDesdeEA(p.tasaEA);
  const extraPactado = p.abonoExtraMensual ?? 0;
  const cuotaBase = cuotaFija(p.monto, tasaMensual, p.plazoMeses);
  const capitalConstante = p.monto / p.plazoMeses;

  const filas: FilaAmortizacion[] = [];
  let saldo = p.monto;

  for (let mes = 1; mes <= p.plazoMeses && saldo > CENTAVO; mes++) {
    const interes = saldo * tasaMensual;
    let abonoCapital = p.modalidad === 'cuota-fija' ? cuotaBase - interes : capitalConstante;
    if (mes === p.plazoMeses || abonoCapital > saldo) abonoCapital = saldo;
    const abonoExtra = Math.min(extraPactado, saldo - abonoCapital);
    const saldoFinal = saldo - abonoCapital - abonoExtra;

    filas.push({
      mes,
      saldoInicial: saldo,
      interes,
      abonoCapital,
      abonoExtra,
      cuota: interes + abonoCapital + abonoExtra,
      saldoFinal: saldoFinal < CENTAVO ? 0 : saldoFinal,
    });
    saldo = saldoFinal;
  }

  const totalIntereses = filas.reduce((s, f) => s + f.interes, 0);
  const totalPagado = filas.reduce((s, f) => s + f.cuota, 0);
  return {
    tasaMensual,
    filas,
    primeraCuota: filas[0].cuota,
    totalIntereses,
    totalPagado,
    mesesReales: filas.length,
  };
}

/** Exporta la tabla a CSV con separador punto y coma (lo que espera Excel en español). */
export function tablaACsv(filas: FilaAmortizacion[]): string {
  const encabezado = 'Mes;Saldo inicial;Interés;Abono a capital;Abono extra;Cuota;Saldo final';
  const redondear = (n: number) => Math.round(n).toString();
  const lineas = filas.map((f) =>
    [f.mes, f.saldoInicial, f.interes, f.abonoCapital, f.abonoExtra, f.cuota, f.saldoFinal]
      .map((v, i) => (i === 0 ? String(v) : redondear(v)))
      .join(';'),
  );
  return [encabezado, ...lineas].join('\n');
}

const formatoCop = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatearPesos(valor: number): string {
  return formatoCop.format(Math.round(valor));
}
