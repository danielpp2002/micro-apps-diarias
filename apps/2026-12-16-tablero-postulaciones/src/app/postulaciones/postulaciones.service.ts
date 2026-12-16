import { computed, Injectable, InjectionToken, inject, signal } from '@angular/core';
import {
  aFechaIso,
  calcularEstadisticas,
  esPostulacion,
  Etapa,
  NuevaPostulacion,
  Postulacion,
} from './modelo';

export const CLAVE_ALMACENAMIENTO = 'tablero-postulaciones';

/** Devuelve la fecha de hoy (AAAA-MM-DD). Se inyecta para poder fijarla en los tests. */
export const HOY = new InjectionToken<() => string>('HOY', {
  providedIn: 'root',
  factory: () => () => aFechaIso(new Date()),
});

@Injectable({ providedIn: 'root' })
export class PostulacionesService {
  private readonly hoy = inject(HOY);
  private readonly lista = signal<Postulacion[]>(this.cargar());

  readonly postulaciones = this.lista.asReadonly();
  readonly estadisticas = computed(() => calcularEstadisticas(this.lista(), this.hoy()));

  fechaDeHoy(): string {
    return this.hoy();
  }

  agregar(datos: NuevaPostulacion): Postulacion {
    const nueva: Postulacion = {
      ...datos,
      empresa: datos.empresa.trim(),
      cargo: datos.cargo.trim(),
      enlace: datos.enlace?.trim() || null,
      id: crypto.randomUUID(),
      etapa: 'postulado',
      actualizada: datos.fechaPostulacion,
    };
    this.actualizar((lista) => [nueva, ...lista]);
    return nueva;
  }

  mover(id: string, etapa: Etapa): void {
    this.actualizar((lista) =>
      lista.map((p) =>
        p.id === id && p.etapa !== etapa ? { ...p, etapa, actualizada: this.hoy() } : p,
      ),
    );
  }

  eliminar(id: string): void {
    this.actualizar((lista) => lista.filter((p) => p.id !== id));
  }

  exportar(): string {
    return JSON.stringify(this.lista(), null, 2);
  }

  /**
   * Reemplaza el tablero con el contenido de un respaldo JSON.
   * Si el archivo no es válido no toca nada y lanza un error con un mensaje para el usuario.
   */
  importar(json: string): number {
    let datos: unknown;
    try {
      datos = JSON.parse(json);
    } catch {
      throw new Error('El archivo no es un JSON válido.');
    }
    if (!Array.isArray(datos) || !datos.every(esPostulacion)) {
      throw new Error('El archivo no tiene el formato de un respaldo del tablero.');
    }
    this.actualizar(() => datos);
    return datos.length;
  }

  private actualizar(cambio: (lista: Postulacion[]) => Postulacion[]): void {
    this.lista.update(cambio);
    localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(this.lista()));
  }

  private cargar(): Postulacion[] {
    try {
      const datos: unknown = JSON.parse(localStorage.getItem(CLAVE_ALMACENAMIENTO) ?? '[]');
      return Array.isArray(datos) ? datos.filter(esPostulacion) : [];
    } catch {
      return [];
    }
  }
}
