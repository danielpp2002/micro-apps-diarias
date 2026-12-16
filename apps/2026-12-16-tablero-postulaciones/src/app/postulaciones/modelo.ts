/** Etapas del proceso de selección, en el orden en que se muestran en el tablero. */
export type Etapa = 'postulado' | 'entrevista' | 'prueba-tecnica' | 'oferta' | 'descartado';

export type Modalidad = 'remoto' | 'hibrido' | 'presencial';

export interface Postulacion {
  id: string;
  empresa: string;
  cargo: string;
  modalidad: Modalidad;
  /** Salario mensual ofrecido en COP, si la vacante lo publica. */
  salario: number | null;
  enlace: string | null;
  /** Fecha de postulación (AAAA-MM-DD). */
  fechaPostulacion: string;
  etapa: Etapa;
  /** Última vez que cambió de etapa (AAAA-MM-DD). Sirve para saber si toca hacer seguimiento. */
  actualizada: string;
}

export type NuevaPostulacion = Pick<
  Postulacion,
  'empresa' | 'cargo' | 'modalidad' | 'salario' | 'enlace' | 'fechaPostulacion'
>;

export const ETAPAS: readonly { id: Etapa; nombre: string }[] = [
  { id: 'postulado', nombre: 'Postulado' },
  { id: 'entrevista', nombre: 'Entrevista' },
  { id: 'prueba-tecnica', nombre: 'Prueba técnica' },
  { id: 'oferta', nombre: 'Oferta' },
  { id: 'descartado', nombre: 'Descartado' },
];

export const MODALIDADES: readonly { id: Modalidad; nombre: string }[] = [
  { id: 'remoto', nombre: 'Remoto' },
  { id: 'hibrido', nombre: 'Híbrido' },
  { id: 'presencial', nombre: 'Presencial' },
];

/** Etapas en las que el proceso sigue vivo y vale la pena escribirle al reclutador. */
const ETAPAS_ACTIVAS: readonly Etapa[] = ['postulado', 'entrevista', 'prueba-tecnica'];

export const DIAS_PARA_SEGUIMIENTO = 10;

const MS_POR_DIA = 24 * 60 * 60 * 1000;

/** Días calendario entre dos fechas AAAA-MM-DD (en UTC, para no depender de la zona horaria). */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / MS_POR_DIA);
}

/** Convierte una fecha a AAAA-MM-DD usando la fecha local del usuario. */
export function aFechaIso(fecha: Date): string {
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${fecha.getFullYear()}-${mes}-${dia}`;
}

export function necesitaSeguimiento(
  p: Postulacion,
  hoy: string,
  umbral = DIAS_PARA_SEGUIMIENTO,
): boolean {
  return ETAPAS_ACTIVAS.includes(p.etapa) && diasEntre(p.actualizada, hoy) >= umbral;
}

export interface Estadisticas {
  total: number;
  activas: number;
  ofertas: number;
  /** Porcentaje (0-100, entero) de postulaciones que pasaron de "Postulado" a una etapa con contacto. */
  tasaRespuesta: number;
  pendientesSeguimiento: number;
}

export function calcularEstadisticas(lista: readonly Postulacion[], hoy: string): Estadisticas {
  const total = lista.length;
  const conRespuesta = lista.filter((p) =>
    (['entrevista', 'prueba-tecnica', 'oferta'] as Etapa[]).includes(p.etapa),
  ).length;
  return {
    total,
    activas: lista.filter((p) => ETAPAS_ACTIVAS.includes(p.etapa)).length,
    ofertas: lista.filter((p) => p.etapa === 'oferta').length,
    tasaRespuesta: total === 0 ? 0 : Math.round((conRespuesta / total) * 100),
    pendientesSeguimiento: lista.filter((p) => necesitaSeguimiento(p, hoy)).length,
  };
}

export interface Filtro {
  texto: string;
  modalidad: Modalidad | 'todas';
}

/** Quita tildes y pasa a minúsculas para que "Bogotá" y "bogota" coincidan. */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

export function filtrar(lista: readonly Postulacion[], filtro: Filtro): Postulacion[] {
  const texto = normalizar(filtro.texto);
  return lista.filter(
    (p) =>
      (filtro.modalidad === 'todas' || p.modalidad === filtro.modalidad) &&
      (texto === '' || normalizar(`${p.empresa} ${p.cargo}`).includes(texto)),
  );
}

const ETAPAS_VALIDAS = new Set<string>(ETAPAS.map((e) => e.id));
const MODALIDADES_VALIDAS = new Set<string>(MODALIDADES.map((m) => m.id));
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** Valida un objeto que viene de localStorage o de un archivo importado. */
export function esPostulacion(valor: unknown): valor is Postulacion {
  if (typeof valor !== 'object' || valor === null) return false;
  const p = valor as Record<string, unknown>;
  return (
    typeof p['id'] === 'string' &&
    typeof p['empresa'] === 'string' &&
    p['empresa'].trim() !== '' &&
    typeof p['cargo'] === 'string' &&
    p['cargo'].trim() !== '' &&
    typeof p['modalidad'] === 'string' &&
    MODALIDADES_VALIDAS.has(p['modalidad']) &&
    typeof p['etapa'] === 'string' &&
    ETAPAS_VALIDAS.has(p['etapa']) &&
    (p['salario'] === null || (typeof p['salario'] === 'number' && p['salario'] >= 0)) &&
    (p['enlace'] === null || typeof p['enlace'] === 'string') &&
    typeof p['fechaPostulacion'] === 'string' &&
    FECHA.test(p['fechaPostulacion']) &&
    typeof p['actualizada'] === 'string' &&
    FECHA.test(p['actualizada'])
  );
}
