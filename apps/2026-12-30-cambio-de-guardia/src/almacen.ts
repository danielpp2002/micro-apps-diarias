import ejemplo from './ejemplo.json';
import { aplicar, esSolicitud, sonGuardias, type Cambio, type Guardia, type Solicitud } from './guardias';

export const CLAVE = 'cambio-de-guardia:v1';

export interface Tablero {
  solicitud: Solicitud;
  /** El plan como lo devolvió la API. Los cambios se aplican encima, en orden. */
  guardias: Guardia[];
  cambios: Cambio[];
}

/** Respuesta real de la API, para probar la app sin encenderla. */
export const EJEMPLO: Tablero = {
  solicitud: ejemplo.solicitud,
  guardias: ejemplo.plan.guardias as Guardia[],
  cambios: [],
};

export function cargar(): Tablero {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) ?? 'null') as Partial<Tablero> | null;
    if (datos && esSolicitud(datos.solicitud) && sonGuardias(datos.guardias) && Array.isArray(datos.cambios)) {
      const nombres = new Set(datos.solicitud.personas.map((p) => p.nombre));
      datos.cambios.reduce((guardias, c) => {
        if (!nombres.has(c.recibe)) throw new Error('Persona desconocida');
        return aplicar(guardias, c); // Falla si el cambio no corresponde al plan.
      }, datos.guardias);
      return datos as Tablero;
    }
  } catch {
    // Datos dañados o almacenamiento bloqueado: se muestra el ejemplo.
  }
  return EJEMPLO;
}

export function guardar(tablero: Tablero): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(tablero));
  } catch {
    // Sin almacenamiento la app funciona, solo que no recuerda el plan.
  }
}
