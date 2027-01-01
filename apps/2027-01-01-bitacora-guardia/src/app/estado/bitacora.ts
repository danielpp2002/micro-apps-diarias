import {
  computed,
  DestroyRef,
  DOCUMENT,
  inject,
  Injectable,
  InjectionToken,
  signal,
} from '@angular/core';
import {
  Apuntes,
  Atencion,
  cerrarTramo,
  EnCurso,
  estaCompleta,
  Resultado,
  RESULTADOS,
  revisarTramo,
  SIN_APUNTES,
} from '../dominio/atencion';
import { alMinuto, DIA, Instante } from '../dominio/tiempo';

export const CLAVE = 'bitacora-guardia';

export const RELOJ = new InjectionToken<() => Instante>('RELOJ', {
  factory: () => () => Date.now(),
});
export const ALMACEN = new InjectionToken<Pick<Storage, 'getItem' | 'setItem'>>('ALMACEN', {
  factory: () => inject(DOCUMENT).defaultView!.localStorage,
});

export interface Datos {
  nombre: string;
  enCurso: EnCurso | null;
  atenciones: Atencion[];
}

/** Estado de la app: lo guardado en el navegador y lo que se deriva de ello. */
@Injectable({ providedIn: 'root' })
export class Bitacora {
  private readonly almacen = inject(ALMACEN);
  private readonly reloj = inject(RELOJ);
  private readonly datos = signal<Datos>(this.leer());

  readonly ahora = signal(this.reloj());
  readonly errorAlGuardar = signal(false);

  readonly nombre = computed(() => this.datos().nombre);
  readonly enCurso = computed(() => this.datos().enCurso);
  /** De la más reciente a la más antigua. */
  readonly atenciones = computed(() =>
    [...this.datos().atenciones].sort((a, b) => b.inicio - a.inicio),
  );
  readonly porCompletar = computed(() => this.atenciones().filter((a) => !estaCompleta(a)));
  readonly servicios = computed(() =>
    [...new Set(this.atenciones().map((a) => a.servicio))].filter(Boolean).sort(),
  );

  constructor() {
    const ventana = inject(DOCUMENT).defaultView!;
    // Otra pestaña guardó cambios: se releen para no pisarlos.
    const alCambiarOtra = (e: StorageEvent) => {
      if (e.key === CLAVE || e.key === null) this.datos.set(this.leer());
    };
    ventana.addEventListener('storage', alCambiarOtra);
    inject(DestroyRef).onDestroy(() => ventana.removeEventListener('storage', alCambiarOtra));
  }

  actualizarHora(): Instante {
    this.ahora.set(this.reloj());
    return this.ahora();
  }

  buscar(id: string): Atencion | undefined {
    return this.datos().atenciones.find((a) => a.id === id);
  }

  ponerNombre(nombre: string): void {
    this.cambiar({ nombre: limpiar(nombre) });
  }

  empezar(): void {
    if (!this.enCurso()) {
      this.cambiar({ enCurso: { ...SIN_APUNTES, inicio: this.actualizarHora() } });
    }
  }

  /** Guarda cada apunte al escribirlo: si se apaga el celular, no se pierde. */
  anotar(apuntes: Partial<Apuntes>): void {
    const enCurso = this.enCurso();
    if (enCurso) this.cambiar({ enCurso: { ...enCurso, ...apuntes } });
  }

  /**
   * Cierra la atención ahora o, si se olvidó detenerla, a la hora que se indique.
   * Devuelve el motivo cuando no se puede.
   */
  terminar(fin: Instante = this.actualizarHora()): string | null {
    const enCurso = this.enCurso();
    if (!enCurso) return null;
    const ahora = this.actualizarHora();
    if (fin < alMinuto(enCurso.inicio)) return 'Debe terminar después de empezar.';
    if (fin > ahora) return 'No puede terminar en el futuro.';
    if (fin - enCurso.inicio > DIA) {
      return 'Lleva más de 24 horas. Escribe a qué hora terminó de verdad.';
    }
    const { atenciones } = this.datos();
    const atencion: Atencion = {
      ...conTextosLimpios(enCurso),
      ...cerrarTramo(enCurso.inicio, fin, atenciones),
      id: this.idNuevo(),
    };
    this.cambiar({ enCurso: null, atenciones: [...atenciones, atencion] });
    return null;
  }

  descartar(): void {
    this.cambiar({ enCurso: null });
  }

  /** Crea o corrige una atención escrita a mano. Devuelve el motivo cuando no se puede. */
  guardar(datos: Omit<Atencion, 'id'>, id?: string): string | null {
    const otras = this.datos().atenciones.filter((a) => a.id !== id);
    const motivo = revisarTramo(
      datos.inicio,
      datos.fin,
      this.actualizarHora(),
      otras,
      this.enCurso(),
    );
    if (motivo) return motivo;
    const atencion = { ...conTextosLimpios(datos), id: id ?? this.idNuevo() };
    this.cambiar({ atenciones: [...otras, atencion] });
    return null;
  }

  borrar(id: string): void {
    this.cambiar({ atenciones: this.datos().atenciones.filter((a) => a.id !== id) });
  }

  /** `crypto.randomUUID` no existe si se abre por HTTP desde el celular. */
  private idNuevo(): string {
    return `${this.reloj().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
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

const limpiar = (texto: string) => texto.replace(/\s+/g, ' ').trim();

function conTextosLimpios<T extends Apuntes>(a: T): T {
  return {
    ...a,
    servicio: limpiar(a.servicio),
    motivo: limpiar(a.motivo),
    nota: a.nota.trim(),
  };
}

/** Conserva lo que se entiende de lo guardado y descarta el resto. */
export function sanear(valor: unknown): Datos {
  const v = objeto(valor);
  const enCurso = objeto(v['enCurso']);
  const atenciones = Array.isArray(v['atenciones']) ? v['atenciones'].map(objeto) : [];
  return {
    nombre: texto(v['nombre']),
    enCurso: esInstante(enCurso['inicio'])
      ? { ...apuntes(enCurso), inicio: enCurso['inicio'] }
      : null,
    atenciones: atenciones.flatMap((a) => {
      const { id, inicio, fin } = a;
      return typeof id === 'string' && esInstante(inicio) && esInstante(fin) && inicio < fin
        ? [{ ...apuntes(a), id, inicio, fin }]
        : [];
    }),
  };
}

function apuntes(v: Record<string, unknown>): Apuntes {
  return {
    servicio: texto(v['servicio']),
    motivo: texto(v['motivo']),
    nota: texto(v['nota']),
    resultado: RESULTADOS.some((r) => r.id === v['resultado'])
      ? (v['resultado'] as Resultado)
      : null,
  };
}

function objeto(valor: unknown): Record<string, unknown> {
  return typeof valor === 'object' && valor !== null ? (valor as Record<string, unknown>) : {};
}

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor : '');

/** Entre 2000 y 2100: fuera de ahí las fechas no se pueden mostrar ni liquidar. */
function esInstante(valor: unknown): valor is Instante {
  return Number.isInteger(valor) && (valor as number) > 946e9 && (valor as number) < 4102e9;
}
