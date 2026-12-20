export type TipoContrato = 'laboral' | 'integral' | 'servicios';

export interface Oferta {
  id: string;
  nombre: string;
  contrato: TipoContrato;
  /** Salario mensual (laboral o integral) u honorarios mensuales (prestación de servicios). */
  salario: number;
  /** Días a la semana que hay que ir a la oficina (0 = remoto). */
  diasPresenciales: number;
  /** Costo de ida y vuelta a la oficina en un día. */
  costoTransporteDia: number;
  /** Beneficios mensuales que no son salario: bonos de alimentación, auxilios, etc. */
  beneficios: number;
}

export interface ParametrosAnio {
  anio: number;
  smmlv: number;
  auxilioTransporte: number;
}

/** Decreto 0159 de 2026 (salario mínimo y auxilio de transporte transitorios para 2026). */
export const PARAMETROS_2026: ParametrosAnio = {
  anio: 2026,
  smmlv: 1_750_905,
  auxilioTransporte: 249_095,
};

export const TASAS = {
  saludEmpleado: 0.04,
  pensionEmpleado: 0.04,
  saludIndependiente: 0.125,
  pensionIndependiente: 0.16,
  arlRiesgoI: 0.00522,
  baseIntegral: 0.7,
  baseIndependiente: 0.4,
  interesesCesantias: 0.12,
} as const;

export const SEMANAS_POR_MES = 52 / 12;
export const MAX_OFERTAS = 4;

export interface Resultado {
  oferta: Oferta;
  ibc: number;
  salud: number;
  pension: number;
  solidaridad: number;
  arl: number;
  deducciones: number;
  auxilioTransporte: number;
  netoMensual: number;
  prima: number;
  cesantias: number;
  interesesCesantias: number;
  costoTransporteMensual: number;
  ingresoAnual: number;
  equivalenteMensual: number;
  diasVacaciones: number;
}

export interface ResultadoComparado extends Resultado {
  puesto: number;
  diferenciaConMejor: number;
}

/**
 * Fondo de Solidaridad Pensional (Ley 797 de 2003, art. 8): 1 % desde 4 SMMLV
 * y 0,2 puntos más por cada salario mínimo desde 16 SMMLV, hasta 2 % desde 20.
 */
export function porcentajeSolidaridad(ibc: number, smmlv: number): number {
  const salarios = ibc / smmlv;
  if (salarios < 4) return 0;
  if (salarios < 16) return 0.01;
  if (salarios >= 20) return 0.02;
  return 0.01 + 0.002 * (Math.floor(salarios) - 15);
}

export function validarOferta(o: Oferta, p: ParametrosAnio = PARAMETROS_2026): string[] {
  const errores: string[] = [];
  if (!o.nombre.trim()) errores.push('Escribe un nombre para la oferta.');
  if (!Number.isFinite(o.salario) || o.salario <= 0) {
    errores.push('El salario debe ser mayor que cero.');
  } else if (o.contrato === 'laboral' && o.salario < p.smmlv) {
    errores.push(`Un contrato laboral no puede pagar menos del mínimo (${formatoCOP(p.smmlv)}).`);
  } else if (o.contrato === 'integral' && o.salario < 13 * p.smmlv) {
    errores.push(`El salario integral debe ser de al menos 13 mínimos (${formatoCOP(13 * p.smmlv)}).`);
  }
  if (!Number.isInteger(o.diasPresenciales) || o.diasPresenciales < 0 || o.diasPresenciales > 7) {
    errores.push('Los días presenciales deben ser un entero entre 0 y 7.');
  }
  if (!Number.isFinite(o.costoTransporteDia) || o.costoTransporteDia < 0) {
    errores.push('El costo de transporte no puede ser negativo.');
  }
  if (!Number.isFinite(o.beneficios) || o.beneficios < 0) {
    errores.push('Los beneficios no pueden ser negativos.');
  }
  return errores;
}

function baseCotizacion(o: Oferta, p: ParametrosAnio): number {
  const proporcion =
    o.contrato === 'integral' ? TASAS.baseIntegral
    : o.contrato === 'servicios' ? TASAS.baseIndependiente
    : 1;
  const base = o.salario * proporcion;
  return Math.min(Math.max(base, p.smmlv), 25 * p.smmlv);
}

export function calcularOferta(o: Oferta, p: ParametrosAnio = PARAMETROS_2026): Resultado {
  const ibc = baseCotizacion(o, p);
  const independiente = o.contrato === 'servicios';

  const salud = ibc * (independiente ? TASAS.saludIndependiente : TASAS.saludEmpleado);
  const pension = ibc * (independiente ? TASAS.pensionIndependiente : TASAS.pensionEmpleado);
  const solidaridad = ibc * porcentajeSolidaridad(ibc, p.smmlv);
  // La ARL del empleado la paga el empleador; el contratista la paga él mismo.
  const arl = independiente ? ibc * TASAS.arlRiesgoI : 0;
  const deducciones = salud + pension + solidaridad + arl;

  const auxilioTransporte =
    o.contrato === 'laboral' && o.salario <= 2 * p.smmlv ? p.auxilioTransporte : 0;

  const conPrestaciones = o.contrato === 'laboral';
  const basePrestaciones = o.salario + auxilioTransporte;
  const prima = conPrestaciones ? basePrestaciones : 0;
  const cesantias = conPrestaciones ? basePrestaciones : 0;
  const interesesCesantias = cesantias * TASAS.interesesCesantias;

  const netoMensual = o.salario + auxilioTransporte + o.beneficios - deducciones;
  const costoTransporteMensual = o.diasPresenciales * o.costoTransporteDia * SEMANAS_POR_MES;
  const ingresoAnual =
    12 * (netoMensual - costoTransporteMensual) + prima + cesantias + interesesCesantias;

  return {
    oferta: o,
    ibc,
    salud,
    pension,
    solidaridad,
    arl,
    deducciones,
    auxilioTransporte,
    netoMensual,
    prima,
    cesantias,
    interesesCesantias,
    costoTransporteMensual,
    ingresoAnual,
    equivalenteMensual: ingresoAnual / 12,
    diasVacaciones: independiente ? 0 : 15,
  };
}

/** Calcula las ofertas válidas y las ordena de mayor a menor ingreso anual real. */
export function compararOfertas(
  ofertas: Oferta[],
  p: ParametrosAnio = PARAMETROS_2026,
): ResultadoComparado[] {
  const resultados = ofertas
    .filter((o) => validarOferta(o, p).length === 0)
    .map((o) => calcularOferta(o, p))
    .sort((a, b) => b.ingresoAnual - a.ingresoAnual);
  const mejor = resultados[0]?.ingresoAnual ?? 0;
  return resultados.map((r, i) => ({
    ...r,
    puesto: i + 1,
    diferenciaConMejor: r.ingresoAnual - mejor,
  }));
}

const formateador = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 0,
});

export function formatoCOP(valor: number): string {
  // Evita mostrar "-$ 0" por residuos de punto flotante.
  return formateador.format(Math.round(valor) || 0).replace(/\u00a0/g, ' ');
}

export const NOMBRES_CONTRATO: Record<TipoContrato, string> = {
  laboral: 'Laboral (término fijo o indefinido)',
  integral: 'Salario integral',
  servicios: 'Prestación de servicios',
};
