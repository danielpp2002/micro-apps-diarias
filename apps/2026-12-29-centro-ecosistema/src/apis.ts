/** Consultas que combinan dos APIs del ecosistema. */
export class ErrorApi extends Error {}

async function pedir<T>(ruta: string, cuerpo?: unknown): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(
      ruta,
      cuerpo === undefined
        ? undefined
        : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) },
    );
  } catch {
    throw new ErrorApi('No hay conexión con la puerta. Revisa que siga encendida.');
  }
  const datos: unknown = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new ErrorApi(mensajeDeError(datos, respuesta.status));
  return datos as T;
}

/** Las APIs responden ProblemDetails; los errores de validación vienen agrupados por campo. */
export function mensajeDeError(datos: unknown, codigo: number): string {
  const p = (typeof datos === 'object' && datos !== null ? datos : {}) as {
    title?: string;
    detail?: string;
    errors?: Record<string, string[]>;
  };
  const deCampos = Object.values(p.errors ?? {}).flat();
  if (deCampos.length > 0) return deCampos.join(' ');
  if (codigo >= 500 && p.title) return [p.title, p.detail].filter(Boolean).join('. ');
  return p.detail ?? p.title ?? `La app respondió con el código ${codigo}.`;
}

export interface Ciudad {
  id: string;
  nombre: string;
}

export const ciudades = () => pedir<Ciudad[]>('/apps/pico-placa/api/ciudades');

export interface ConsultaCarro {
  puedeCircular: boolean;
  mensaje: string;
  proximaRestriccion: string | null;
}

/** Valida la placa con el Validador CO y, si existe ese formato, consulta el pico y placa. */
export async function consultarCarro(ciudad: string, placa: string): Promise<ConsultaCarro> {
  const validacion = await pedir<{ valido: boolean; mensaje: string }>(
    `/apps/validador/api/validar/placa/${encodeURIComponent(placa.trim())}`,
  );
  if (!validacion.valido) throw new ErrorApi(validacion.mensaje);
  const consulta = new URLSearchParams({ ciudad, placa: placa.trim() });
  return pedir<ConsultaCarro>(`/apps/pico-placa/api/pico-placa?${consulta}`);
}

export interface DatosContrato {
  fechaIngreso: string;
  fechaRetiro: string;
  salarioMensual: number;
  tipoContrato: 'Indefinido' | 'TerminoFijo' | 'ObraLabor';
  fechaFinPactada: string;
  motivo: 'renuncia' | 'despido-sin-justa-causa';
}

export interface Parte {
  concepto: string;
  valor: number;
}

export interface CierreContrato {
  partes: Parte[];
  total: number;
  /** Lo que no se pudo calcular. Con algo aquí, el total está incompleto. */
  errores: string[];
}

/** Suma lo que calculan dos APIs independientes: prestaciones e indemnización. */
export async function calcularCierre(d: DatosContrato): Promise<CierreContrato> {
  const prestaciones = pedir<{ conceptos: Parte[] }>('/apps/prestaciones/api/liquidaciones', {
    fechaIngreso: d.fechaIngreso,
    fechaCorte: d.fechaRetiro,
    salarioMensual: d.salarioMensual,
  }).then((r) => r.conceptos.map(({ concepto, valor }) => ({ concepto, valor })));

  const indemnizacion =
    d.motivo === 'renuncia'
      ? Promise.resolve<Parte[]>([])
      : pedir<{ valor: number }>('/apps/indemnizacion/api/indemnizaciones', {
          tipoContrato: d.tipoContrato,
          fechaIngreso: d.fechaIngreso,
          fechaTerminacion: d.fechaRetiro,
          salarioMensual: d.salarioMensual,
          fechaFinPactada: d.tipoContrato === 'Indefinido' ? null : d.fechaFinPactada || null,
        }).then((r) => [{ concepto: 'Indemnización', valor: r.valor }]);

  const resultados = await Promise.allSettled([prestaciones, indemnizacion]);
  const partes = resultados.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const errores = resultados.flatMap((r) =>
    r.status === 'rejected' ? [r.reason instanceof Error ? r.reason.message : String(r.reason)] : [],
  );
  return { partes, total: partes.reduce((s, p) => s + p.valor, 0), errores: [...new Set(errores)] };
}

export interface AppCatalogo {
  id: string;
  nombre: string;
  grupo: string;
  tecnologia: string;
  descripcion: string;
  carpeta: string;
  ruta: string | null;
}

export interface EstadoApp {
  id: string;
  disponible: boolean;
  detalle: string;
}

export const catalogo = () => pedir<AppCatalogo[]>('/ecosistema/catalogo');
export const estado = () => pedir<EstadoApp[]>('/ecosistema/estado');
