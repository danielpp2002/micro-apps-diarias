import { inject, Injectable, InjectionToken } from '@angular/core';
import { Perfil } from './carta';

export const CLAVE_PERFIL = 'carta-a-la-medida.perfil';

export const ALMACEN = new InjectionToken<Storage>('Almacenamiento del navegador', {
  providedIn: 'root',
  factory: () => localStorage,
});

export const PERFIL_VACIO: Perfil = {
  nombre: '',
  titulo: '',
  correo: '',
  telefono: '',
  enlace: '',
  anios: null,
  habilidades: '',
  logros: '',
};

/** Guarda solo el perfil: la vacante cambia en cada postulación. */
@Injectable({ providedIn: 'root' })
export class AlmacenPerfil {
  private readonly almacen = inject(ALMACEN);

  leer(): Perfil {
    try {
      const datos: unknown = JSON.parse(this.almacen.getItem(CLAVE_PERFIL) ?? 'null');
      return sanear(datos);
    } catch {
      return { ...PERFIL_VACIO };
    }
  }

  /** Devuelve false si el navegador no deja guardar (modo privado o sin espacio). */
  guardar(perfil: Perfil): boolean {
    try {
      this.almacen.setItem(CLAVE_PERFIL, JSON.stringify(perfil));
      return true;
    } catch {
      return false;
    }
  }
}

/** Toma campo por campo lo que tenga el tipo correcto e ignora el resto. */
function sanear(datos: unknown): Perfil {
  if (typeof datos !== 'object' || datos === null) return { ...PERFIL_VACIO };
  const d = datos as Record<string, unknown>;
  const texto = (clave: string) => (typeof d[clave] === 'string' ? d[clave] : '');
  const anios = d['anios'];
  return {
    nombre: texto('nombre'),
    titulo: texto('titulo'),
    correo: texto('correo'),
    telefono: texto('telefono'),
    enlace: texto('enlace'),
    anios: typeof anios === 'number' && anios >= 0 ? anios : null,
    habilidades: texto('habilidades'),
    logros: texto('logros'),
  };
}
