import { Modalidad, MODALIDADES, NuevaPostulacion, Postulacion } from './postulaciones/modelo';

/**
 * Enlaces con las demás apps del ecosistema (ver ecosistema/README.md).
 * Los datos viajan en la dirección, así ninguna app escribe en lo que guarda otra.
 */

/** Dirección de otra app, o null si esta se abrió sola y no hay a dónde ir. */
export function enlaceA(
  destino: string,
  datos: Record<string, string | number | null> = {},
  rutaActual = location.pathname,
): string | null {
  const base = /^(.*\/apps\/)[^/]+\//.exec(rutaActual)?.[1];
  if (!base) return null;
  const consulta = new URLSearchParams();
  for (const [clave, valor] of Object.entries(datos)) {
    if (valor !== null && valor !== '') consulta.set(clave, String(valor));
  }
  return `${base}${destino}/${consulta.size ? `?${consulta}` : ''}`;
}

/** Quita los datos recibidos de la dirección, para no repetirlos al recargar. */
export function limpiarDireccion(): void {
  history.replaceState(history.state, '', location.pathname + location.hash);
}

/** Postulación que llega desde otra app. Solo pasan los campos que se entienden. */
export function postulacionRecibida(consulta: string): Partial<NuevaPostulacion> | null {
  const q = new URLSearchParams(consulta);
  const texto = (clave: string) => q.get(clave)?.trim() ?? '';
  const datos: Partial<NuevaPostulacion> = {};
  if (texto('empresa')) datos.empresa = texto('empresa');
  if (texto('cargo')) datos.cargo = texto('cargo');
  if (/^https?:\/\/\S+$/.test(texto('enlace'))) datos.enlace = texto('enlace');
  if (/^\d+$/.test(texto('salario'))) datos.salario = Number(texto('salario'));
  const modalidad = MODALIDADES.find((m) => m.id === q.get('modalidad'));
  if (modalidad) datos.modalidad = modalidad.id;
  return datos.empresa || datos.cargo ? datos : null;
}

const DIAS_PRESENCIALES: Record<Modalidad, number> = { remoto: 0, hibrido: 3, presencial: 5 };

/** Lo que conviene hacer con una postulación según la etapa en la que va. */
export function siguientePaso(
  p: Postulacion,
  rutaActual?: string,
): { texto: string; enlace: string } | null {
  const paso = (texto: string, enlace: string | null) => (enlace ? { texto, enlace } : null);
  switch (p.etapa) {
    case 'postulado':
      return paso(
        'Escribir carta',
        enlaceA('carta', { empresa: p.empresa, cargo: p.cargo }, rutaActual),
      );
    case 'entrevista':
    case 'prueba-tecnica':
      return paso('Repasar preguntas', enlaceA('repaso', {}, rutaActual));
    case 'oferta':
      return paso(
        'Comparar oferta',
        enlaceA(
          'comparador',
          { nombre: p.empresa, salario: p.salario, dias: DIAS_PRESENCIALES[p.modalidad] },
          rutaActual,
        ),
      );
    case 'descartado':
      return null;
  }
}
