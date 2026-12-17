/** Datos de prueba: misma forma que guarda el tablero en localStorage y en el respaldo JSON. */
export type Etapa = 'postulado' | 'entrevista' | 'prueba-tecnica' | 'oferta' | 'descartado';
export type Modalidad = 'remoto' | 'hibrido' | 'presencial';

export interface Postulacion {
  id: string;
  empresa: string;
  cargo: string;
  modalidad: Modalidad;
  salario: number | null;
  enlace: string | null;
  fechaPostulacion: string;
  etapa: Etapa;
  actualizada: string;
}

/** Fecha que ven los tests como "hoy". El reloj del navegador se fija en este día. */
export const HOY = '2026-12-17';

export const NOMBRES_ETAPA: Record<Etapa, string> = {
  postulado: 'Postulado',
  entrevista: 'Entrevista',
  'prueba-tecnica': 'Prueba técnica',
  oferta: 'Oferta',
  descartado: 'Descartado',
};

let secuencia = 0;

/** Patrón "builder": una postulación válida por defecto, con lo que cada test necesite cambiar. */
export function unaPostulacion(cambios: Partial<Postulacion> = {}): Postulacion {
  secuencia += 1;
  return {
    id: `prueba-${secuencia}`,
    empresa: `Empresa ${secuencia}`,
    cargo: `Cargo ${secuencia}`,
    modalidad: 'remoto',
    salario: null,
    enlace: null,
    fechaPostulacion: HOY,
    etapa: 'postulado',
    actualizada: HOY,
    ...cambios,
  };
}

/** Restar días a una fecha AAAA-MM-DD (en UTC, igual que la app). */
export function haceDias(dias: number, desde = HOY): string {
  const fecha = new Date(`${desde}T00:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() - dias);
  return fecha.toISOString().slice(0, 10);
}
