import type { FullConfig } from '@playwright/test';

const NECESARIAS = ['turnos', 'guardias', 'bitacora', 'pago-guardias'];
const ESPERA_MS = 60_000;

/**
 * La puerta responde antes que las APIs, así que se espera a que estén todas. Si el ecosistema ya estaba encendido
 * sin alguna, es mejor decirlo que fallar en cada prueba.
 */
export default async function comprobarApps(config: FullConfig): Promise<void> {
  const limite = Date.now() + ESPERA_MS;
  for (;;) {
    const respuesta = await fetch(`${config.projects[0]!.use.baseURL}/ecosistema/estado`);
    const estado = (await respuesta.json()) as { id: string; disponible: boolean }[];
    const faltan = NECESARIAS.filter((id) => !estado.some((a) => a.id === id && a.disponible));
    if (faltan.length === 0) return;
    if (Date.now() > limite) {
      throw new Error(
        `Estas apps no están encendidas: ${faltan.join(', ')}. Si ya tenías el ecosistema abierto, apágalo y vuelve a intentar.`,
      );
    }
    await new Promise((r) => setTimeout(r, 500));
  }
}
