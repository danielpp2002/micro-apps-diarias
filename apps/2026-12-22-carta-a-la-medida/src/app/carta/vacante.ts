import { buscarMenciones, Habilidad, normalizar } from './habilidades';

export interface Requisito {
  habilidad: Habilidad;
  obligatorio: boolean;
}

export interface AnalisisVacante {
  requisitos: Requisito[];
  /** Años de experiencia pedidos; null si la vacante no lo dice. */
  aniosPedidos: number | null;
  correo: string | null;
}

const CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/;
const RUIDO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+|(?:https?:\/\/|www\.)\S+/g;
const DESEABLE =
  /\b(?:deseables?|deseado|valorables?|se valora(?:ra)?|un plus|como plus|plus|opcional(?:es)?|preferible(?:mente)?|idealmente|nice to have|preferred)\b/;

const NUMEROS: Record<string, number> = {
  un: 1,
  uno: 1,
  one: 1,
  dos: 2,
  two: 2,
  tres: 3,
  three: 3,
  cuatro: 4,
  four: 4,
  cinco: 5,
  five: 5,
  seis: 6,
  six: 6,
};
// El decimal va primero: si no, "1,5 años" se leería como 5.
const NUMERO = `\\d[.,]\\d{1,2}|\\d+|${Object.keys(NUMEROS).join('|')}`;
const TIEMPO = new RegExp(
  `(?<![\\p{L}\\p{N}])(${NUMERO})\\s*(?:\\(\\d+\\))?\\s*(?:(?:a|o|y|-|–|to)\\s*(?:${NUMERO}))?\\s*\\+?\\s*(anos?|years?|mes(?:es)?|months?)(?![\\p{L}])`,
  'gu',
);
/** Frases en las que los años son de la empresa, no del candidato. */
const HABLA_LA_EMPRESA = /\bsomos\b|nuestra (?:empresa|compania)|en el mercado|trayectoria/;

export function analizarVacante(texto: string): AnalisisVacante {
  const normalizado = normalizar(texto).replace(RUIDO, ' ');
  return {
    requisitos: extraerRequisitos(normalizado),
    aniosPedidos: extraerAnios(normalizado),
    correo: texto.match(CORREO)?.[0] ?? null,
  };
}

function frases(linea: string): string[] {
  return linea.split(/(?<=[.;])\s+/);
}

function extraerRequisitos(normalizado: string): Requisito[] {
  const encontrados = new Map<string, Requisito>();
  let seccionDeseable = false;

  for (const linea of normalizado.split(/\r?\n/).map((l) => l.trim())) {
    if (linea.endsWith(':')) seccionDeseable = DESEABLE.test(linea);

    for (const frase of frases(linea)) {
      const menciones = buscarMenciones(frase);
      const opcionales = seccionDeseable
        ? new Set(menciones)
        : mencionesDeseables(frase, menciones);
      for (const mencion of menciones) {
        const previo = encontrados.get(mencion.habilidad.id);
        const obligatorio = !opcionales.has(mencion);
        // Si en algún punto se pide como requisito, manda el requisito.
        if (previo) previo.obligatorio ||= obligatorio;
        else encontrados.set(mencion.habilidad.id, { habilidad: mencion.habilidad, obligatorio });
      }
    }
  }
  const todos = [...encontrados.values()];
  return [...todos.filter((r) => r.obligatorio), ...todos.filter((r) => !r.obligatorio)];
}

/**
 * Decide a qué habilidades de la frase se refiere un "deseable":
 * - "SQL y Docker (deseable)": solo a la que está pegada al paréntesis.
 * - "Java, deseable Docker": a las que vienen después.
 * - "Docker es un plus": si no hay nada después, a toda la frase.
 */
function mencionesDeseables<T extends { inicio: number; fin: number }>(
  frase: string,
  menciones: T[],
): Set<T> {
  const marca = DESEABLE.exec(frase);
  if (!marca) return new Set();

  const previas = menciones.filter((m) => m.fin <= marca.index);
  const ultima = previas.at(-1);
  if (ultima && /^\s*\([^)]*$/.test(frase.slice(ultima.fin, marca.index))) return new Set([ultima]);

  const posteriores = menciones.filter((m) => m.inicio > marca.index);
  return new Set(posteriores.length ? posteriores : menciones);
}

function extraerAnios(normalizado: string): number | null {
  const valores = normalizado
    .split(/\r?\n/)
    .flatMap(frases)
    .filter((f) => /experiencia|experience/.test(f) && !HABLA_LA_EMPRESA.test(f))
    .flatMap((f) => [...f.matchAll(TIEMPO)])
    .map(([, numero, unidad]) => {
      const cantidad = NUMEROS[numero] ?? Number(numero.replace(',', '.'));
      return unidad.startsWith('m') ? cantidad / 12 : cantidad;
    });
  return valores.length ? Math.max(...valores) : null;
}
