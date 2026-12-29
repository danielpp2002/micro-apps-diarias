import { MAX_OFERTAS, type Oferta } from './ofertas';

/**
 * Oferta que llega en la dirección desde otra app (ver ecosistema/README.md):
 * ?nombre=Acme&salario=4000000&dias=3. Solo el nombre es obligatorio.
 */
export type OfertaRecibida = Pick<Oferta, 'nombre'> & Partial<Pick<Oferta, 'salario' | 'diasPresenciales'>>;

export function ofertaRecibida(consulta: string): OfertaRecibida | null {
  const q = new URLSearchParams(consulta);
  const nombre = q.get('nombre')?.trim();
  if (!nombre) return null;
  const salario = q.get('salario') ?? '';
  const dias = q.get('dias') ?? '';
  return {
    nombre,
    ...(/^[1-9]\d*$/.test(salario) ? { salario: Number(salario) } : {}),
    ...(/^[0-7]$/.test(dias) ? { diasPresenciales: Number(dias) } : {}),
  };
}

/**
 * Actualiza la oferta con el mismo nombre o la agrega. Si ya están las que caben,
 * no reemplaza ninguna: devuelve cabe = false para avisarle a la persona.
 */
export function integrar(
  ofertas: Oferta[],
  recibida: OfertaRecibida,
  nueva: () => Oferta,
): { ofertas: Oferta[]; cabe: boolean } {
  const igual = (o: Oferta) => o.nombre.trim().toLowerCase() === recibida.nombre.toLowerCase();
  if (ofertas.some(igual)) {
    return { ofertas: ofertas.map((o) => (igual(o) ? { ...o, ...recibida } : o)), cabe: true };
  }
  if (ofertas.length >= MAX_OFERTAS) return { ofertas, cabe: false };
  return { ofertas: [...ofertas, { ...nueva(), ...recibida }], cabe: true };
}
