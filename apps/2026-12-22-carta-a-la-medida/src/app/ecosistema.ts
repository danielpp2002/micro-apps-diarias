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
