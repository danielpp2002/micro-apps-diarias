/**
 * Dirección de otra app del ecosistema (ver ecosistema/README.md), o null si esta se abrió sola
 * y no hay a dónde ir.
 */
export function enlaceA(destino: string, rutaActual = location.pathname): string | null {
  const base = /^(.*\/apps\/)[^/]+\//.exec(rutaActual)?.[1];
  return base ? `${base}${destino}/` : null;
}
