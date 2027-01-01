import { Atencion } from './atencion';
import { Periodo } from './resumen';
import { aLocal } from './tiempo';

/** Lo que lee Pago de guardias: el mismo formato de `atenciones` en su API. */
export interface ArchivoNomina {
  atenciones: { persona: string; inicio: string; fin: string }[];
}

/** Solo lleva quién y cuándo. El motivo y las notas no le hacen falta a la nómina. */
export function paraNomina(persona: string, atenciones: readonly Atencion[]): ArchivoNomina {
  return {
    atenciones: atenciones.map((a) => ({
      persona,
      inicio: aLocal(a.inicio),
      fin: aLocal(a.fin),
    })),
  };
}

export function nombreArchivo(persona: string, { desde, hasta }: Periodo): string {
  const quien = persona
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return ['atenciones', quien, desde, 'a', hasta].filter(Boolean).join('-') + '.json';
}
