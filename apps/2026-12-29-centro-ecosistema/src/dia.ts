/**
 * "Tu día": lee lo que cada app guardó en este navegador y dice qué toca hacer.
 * Solo lee. Cada app sigue siendo la única que escribe sus datos.
 */
export interface Pendiente {
  id: string;
  texto: string;
  accion: string;
  enlace: string;
}

export interface Resumen {
  postulaciones: { total: number; activas: number; ofertas: number };
  pendientes: Pendiente[];
}

type Lector = Pick<Storage, 'getItem'>;
type Objeto = Record<string, unknown>;

export const CLAVES = {
  tablero: 'tablero-postulaciones',
  perfil: 'carta-a-la-medida.perfil',
  repaso: 'repaso-entrevista',
} as const;

const DIAS_PARA_SEGUIMIENTO = 10;
const ACTIVAS = ['postulado', 'entrevista', 'prueba-tecnica'];
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

export function resumir(almacen: Lector, hoy: string): Resumen {
  const postulaciones = lista(leer(almacen, CLAVES.tablero));
  const enEtapa = (...etapas: string[]) => postulaciones.filter((p) => etapas.includes(String(p['etapa'])));
  const activas = enEtapa(...ACTIVAS);
  const ofertas = enEtapa('oferta');
  const pendientes: Pendiente[] = [];

  const entrevista = objeto(leer(almacen, CLAVES.repaso))['entrevista'];
  const faltan = esFecha(entrevista) ? diasEntre(hoy, entrevista) : -1;
  if (faltan >= 0) {
    pendientes.push({
      id: 'entrevista',
      texto:
        faltan === 0 ? 'Tu entrevista es hoy.'
        : faltan === 1 ? 'Tu entrevista es mañana.'
        : `Faltan ${faltan} días para tu entrevista.`,
      accion: 'Repasar',
      enlace: '/apps/repaso/',
    });
  } else if (enEtapa('entrevista', 'prueba-tecnica').length > 0) {
    pendientes.push({
      id: 'sin-fecha',
      texto: `${contar(enEtapa('entrevista', 'prueba-tecnica').length, 'proceso', 'procesos')} en entrevista o prueba técnica y ninguna fecha de repaso.`,
      accion: 'Poner la fecha',
      enlace: '/apps/repaso/',
    });
  }

  const porSeguir = activas.filter(
    (p) => esFecha(p['actualizada']) && diasEntre(p['actualizada'], hoy) >= DIAS_PARA_SEGUIMIENTO,
  );
  if (porSeguir.length > 0) {
    pendientes.push({
      id: 'seguimiento',
      texto: `${contar(porSeguir.length, 'postulación lleva', 'postulaciones llevan')} ${DIAS_PARA_SEGUIMIENTO} días o más sin cambios: ${nombres(porSeguir)}.`,
      accion: 'Hacer seguimiento',
      enlace: '/apps/tablero/',
    });
  }

  if (ofertas.length > 1) {
    pendientes.push({
      id: 'ofertas',
      texto: `Tienes ${ofertas.length} ofertas para decidir: ${nombres(ofertas)}.`,
      accion: 'Comparar',
      enlace: '/apps/comparador/',
    });
  }

  if (!texto(objeto(leer(almacen, CLAVES.perfil))['habilidades'])) {
    pendientes.push({
      id: 'perfil',
      texto: 'Tu perfil no tiene habilidades. Con ellas, cada carta sale casi lista.',
      accion: 'Completar perfil',
      enlace: '/apps/carta/',
    });
  }

  if (postulaciones.length === 0) {
    pendientes.push({
      id: 'primera',
      texto: 'Aún no hay postulaciones en tu tablero.',
      accion: 'Agregar la primera',
      enlace: '/apps/tablero/',
    });
  }

  return {
    postulaciones: { total: postulaciones.length, activas: activas.length, ofertas: ofertas.length },
    pendientes,
  };
}

/** Fecha local en AAAA-MM-DD. */
export function fechaLocal(fecha: Date): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
}

function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / 86_400_000);
}

function nombres(postulaciones: Objeto[]): string {
  const empresas = [...new Set(postulaciones.map((p) => texto(p['empresa']) || 'sin nombre'))];
  return empresas.length <= 3
    ? empresas.join(', ')
    : `${empresas.slice(0, 3).join(', ')} y ${empresas.length - 3} más`;
}

export function contar(n: number, uno: string, varios: string): string {
  return `${n} ${n === 1 ? uno : varios}`;
}

function leer(almacen: Lector, clave: string): unknown {
  try {
    return JSON.parse(almacen.getItem(clave) ?? 'null');
  } catch {
    return null;
  }
}

function objeto(valor: unknown): Objeto {
  return typeof valor === 'object' && valor !== null ? (valor as Objeto) : {};
}

function lista(valor: unknown): Objeto[] {
  return Array.isArray(valor) ? valor.map(objeto) : [];
}

function texto(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

function esFecha(valor: unknown): valor is string {
  return typeof valor === 'string' && FECHA.test(valor) && !Number.isNaN(Date.parse(valor));
}
