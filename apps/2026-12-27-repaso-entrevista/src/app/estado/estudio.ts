import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import { BANCO } from '../dominio/banco';
import { esFecha, Fecha, fechaLocal } from '../dominio/fechas';
import { avancePorTema, planDelDia, puntosDebiles } from '../dominio/plan';
import { Intento } from '../dominio/progreso';
import { esTema, Tarjeta, TemaId, TEMAS } from '../dominio/tarjeta';

export const CLAVE = 'repaso-entrevista';

export const RELOJ = new InjectionToken<() => Date>('RELOJ', {
  factory: () => () => new Date(),
});
export const ALMACEN = new InjectionToken<Pick<Storage, 'getItem' | 'setItem'>>('ALMACEN', {
  factory: () => inject(DOCUMENT).defaultView!.localStorage,
});

export interface Datos {
  propias: Tarjeta[];
  historial: Record<string, Intento[]>;
  entrevista: Fecha | null;
  temas: TemaId[];
}

/** Estado de la app: lo guardado, y todo lo que se deriva de ello. */
@Injectable({ providedIn: 'root' })
export class Estudio {
  private readonly almacen = inject(ALMACEN);
  private readonly reloj = inject(RELOJ);
  private readonly datos = signal<Datos>(this.leer());

  readonly hoy = signal(fechaLocal(this.reloj()));
  readonly errorAlGuardar = signal(false);

  readonly entrevista = computed(() => this.datos().entrevista);
  readonly temas = computed(() => this.datos().temas);
  readonly historial = computed(() => this.datos().historial);
  readonly tarjetas = computed<Tarjeta[]>(() => [...this.datos().propias, ...BANCO]);
  readonly activas = computed(() => this.tarjetas().filter((t) => this.temas().includes(t.tema)));
  readonly plan = computed(() =>
    planDelDia(this.activas(), this.historial(), this.entrevista(), this.hoy()),
  );
  readonly avance = computed(() => avancePorTema(this.activas(), this.historial()));
  readonly debiles = computed(() => puntosDebiles(this.activas(), this.historial()));

  constructor() {
    const documento = inject(DOCUMENT);
    const ventana = documento.defaultView!;
    const alVolver = () => this.actualizarHoy();
    // Otra pestaña guardó cambios: se releen para no pisarlos.
    const alCambiarOtra = (e: StorageEvent) => {
      if (e.key === CLAVE || e.key === null) this.datos.set(this.leer());
    };
    documento.addEventListener('visibilitychange', alVolver);
    ventana.addEventListener('storage', alCambiarOtra);
    inject(DestroyRef).onDestroy(() => {
      documento.removeEventListener('visibilitychange', alVolver);
      ventana.removeEventListener('storage', alCambiarOtra);
    });
  }

  /** La pestaña puede quedar abierta de un día para otro. */
  actualizarHoy(): void {
    this.hoy.set(fechaLocal(this.reloj()));
  }

  fijarEntrevista(fecha: string): void {
    this.cambiar({ entrevista: esFecha(fecha) ? fecha : null });
  }

  alternarTema(tema: TemaId): void {
    const activos = this.temas();
    this.cambiar({
      temas: activos.includes(tema) ? activos.filter((t) => t !== tema) : [...activos, tema],
    });
  }

  registrar(tarjeta: Tarjeta, mencionados: readonly boolean[]): Intento {
    this.actualizarHoy();
    const omitidos = tarjeta.puntos.filter((_, i) => !mencionados[i]);
    const intento: Intento = {
      fecha: this.hoy(),
      cubiertos: tarjeta.puntos.length - omitidos.length,
      omitidos,
    };
    const historial = this.historial();
    this.cambiar({
      historial: { ...historial, [tarjeta.id]: [...(historial[tarjeta.id] ?? []), intento] },
    });
    return intento;
  }

  esPropia(id: string): boolean {
    return this.datos().propias.some((t) => t.id === id);
  }

  guardarPropia(datos: Omit<Tarjeta, 'id'>, id?: string): void {
    const propias = this.datos().propias;
    this.cambiar({
      propias: id
        ? propias.map((t) => (t.id === id ? { ...datos, id } : t))
        : [{ ...datos, id: this.idNuevo() }, ...propias],
    });
  }

  borrarPropia(id: string): void {
    const historial = { ...this.historial() };
    delete historial[id];
    this.cambiar({ propias: this.datos().propias.filter((t) => t.id !== id), historial });
  }

  private idNuevo(): string {
    const azar = Math.random().toString(36).slice(2, 8);
    return `propia-${this.reloj().getTime().toString(36)}-${azar}`;
  }

  private cambiar(parte: Partial<Datos>): void {
    this.datos.update((d) => ({ ...d, ...parte }));
    try {
      this.almacen.setItem(CLAVE, JSON.stringify(this.datos()));
      this.errorAlGuardar.set(false);
    } catch {
      this.errorAlGuardar.set(true);
    }
  }

  private leer(): Datos {
    try {
      return sanear(JSON.parse(this.almacen.getItem(CLAVE) ?? 'null'));
    } catch {
      return sanear(null);
    }
  }
}

/** Conserva lo que se entiende de lo guardado y descarta el resto. */
export function sanear(valor: unknown): Datos {
  const v = objeto(valor);
  const historial = Object.entries(objeto(v['historial'])).map(
    ([id, intentos]) => [id, lista(intentos).filter(esIntento)] as const,
  );
  return {
    propias: lista(v['propias']).filter(esTarjeta),
    historial: Object.fromEntries(historial.filter(([, intentos]) => intentos.length > 0)),
    entrevista: esFecha(v['entrevista']) ? v['entrevista'] : null,
    temas: Array.isArray(v['temas']) ? v['temas'].filter(esTema) : TEMAS.map((t) => t.id),
  };
}

function objeto(valor: unknown): Record<string, unknown> {
  return typeof valor === 'object' && valor !== null ? (valor as Record<string, unknown>) : {};
}

function lista(valor: unknown): unknown[] {
  return Array.isArray(valor) ? valor : [];
}

function sonTextos(valor: unknown): valor is string[] {
  return Array.isArray(valor) && valor.every((v) => typeof v === 'string');
}

function esIntento(valor: unknown): valor is Intento {
  const v = objeto(valor);
  const cubiertos = v['cubiertos'];
  return (
    esFecha(v['fecha']) &&
    Number.isInteger(cubiertos) &&
    (cubiertos as number) >= 0 &&
    sonTextos(v['omitidos'])
  );
}

function esTarjeta(valor: unknown): valor is Tarjeta {
  const v = objeto(valor);
  return (
    typeof v['id'] === 'string' &&
    typeof v['pregunta'] === 'string' &&
    esTema(v['tema']) &&
    sonTextos(v['puntos']) &&
    v['puntos'].length > 0
  );
}
