import { sonGuardias, type Guardia, type Solicitud } from './guardias';

/** La puerta del ecosistema lleva esta ruta a la API de turnos de soporte (día 11). */
export const RUTA_PLANES = '/apps/turnos/api/planes';

const SIN_API = 'La API de turnos de soporte no responde. Enciéndela e intenta de nuevo.';

export async function planificar(solicitud: Solicitud): Promise<Guardia[]> {
  let respuesta: Response;
  try {
    respuesta = await fetch(RUTA_PLANES, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(solicitud),
    });
  } catch {
    throw new Error(SIN_API);
  }
  const datos = (await respuesta.json().catch(() => null)) as Record<string, unknown> | null;
  if (respuesta.ok && sonGuardias(datos?.guardias)) return datos.guardias;
  if (respuesta.status === 400 && datos) {
    const errores = Array.isArray(datos.errores) ? datos.errores : [datos.detail];
    throw new Error(errores.join('. '));
  }
  throw new Error(SIN_API);
}
