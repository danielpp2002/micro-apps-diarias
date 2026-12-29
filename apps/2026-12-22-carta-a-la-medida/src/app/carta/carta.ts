import { detectarHabilidades, Habilidad } from './habilidades';
import { AnalisisVacante, Requisito } from './vacante';

export interface Perfil {
  nombre: string;
  titulo: string;
  correo: string;
  telefono: string;
  enlace: string;
  anios: number | null;
  /** Texto libre: "Java, Spring Boot, SQL Server..." */
  habilidades: string;
  /** Un logro por línea. */
  logros: string;
}

export interface Destino {
  empresa: string;
  cargo: string;
  contacto: string;
}

export type Tono = 'formal' | 'cercano' | 'breve';

export const TONOS: readonly { id: Tono; nombre: string }[] = [
  { id: 'formal', nombre: 'Formal' },
  { id: 'cercano', nombre: 'Cercano' },
  { id: 'breve', nombre: 'Correo breve' },
];

export interface Comparacion {
  cumple: Requisito[];
  falta: Requisito[];
  /** 0 a 100, o null si no se reconoció ningún requisito. */
  porcentaje: number | null;
  /** true si la vacante pide más años de los que tiene el perfil. */
  faltaExperiencia: boolean;
}

export const ANIOS_MAXIMOS = 60;

/** Los años del perfil, o null si están fuera de rango: la carta no debe repetir un dato con error. */
function aniosValidos({ anios }: Perfil): number | null {
  return anios !== null && anios >= 0 && anios <= ANIOS_MAXIMOS ? anios : null;
}

const MAX_HABILIDADES_EN_CARTA = 6;
const peso = (r: Requisito) => (r.obligatorio ? 2 : 1);
const sumar = (requisitos: Requisito[]) => requisitos.reduce((total, r) => total + peso(r), 0);

export function listarLogros(perfil: Perfil): string[] {
  return perfil.logros
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*[-*•]\s*/, '').trim())
    .filter(Boolean);
}

/** Lo que el perfil respalda: lo escrito en habilidades más lo mencionado en los logros. */
export function habilidadesDelPerfil(perfil: Perfil): Habilidad[] {
  return detectarHabilidades(`${perfil.habilidades}\n${perfil.logros}`);
}

export function comparar(perfil: Perfil, vacante: AnalisisVacante): Comparacion {
  const propias = new Set(habilidadesDelPerfil(perfil).map((h) => h.id));
  const cumple = vacante.requisitos.filter((r) => propias.has(r.habilidad.id));
  const falta = vacante.requisitos.filter((r) => !propias.has(r.habilidad.id));
  const total = sumar(vacante.requisitos);
  const anios = aniosValidos(perfil);
  return {
    cumple,
    falta,
    porcentaje: total ? Math.round((sumar(cumple) / total) * 100) : null,
    faltaExperiencia:
      vacante.aniosPedidos !== null && anios !== null && anios < vacante.aniosPedidos,
  };
}

/**
 * Elige los logros que mejor respaldan la vacante. Es una cobertura voraz: cada logro suma solo
 * por los requisitos que los ya elegidos no cubren, para no repetir tres veces la misma tecnología.
 */
export function elegirLogros(logros: string[], requisitos: Requisito[], maximo: number): string[] {
  const pendientes = new Map(requisitos.map((r) => [r.habilidad.id, r]));
  const candidatos = logros.map((texto) => ({
    texto,
    ids: detectarHabilidades(texto).map((h) => h.id),
  }));
  const elegidos: string[] = [];

  while (elegidos.length < maximo) {
    let mejor: (typeof candidatos)[number] | null = null;
    let mejorPuntaje = 0;
    for (const candidato of candidatos) {
      const puntaje = sumar(candidato.ids.flatMap((id) => pendientes.get(id) ?? []));
      if (puntaje > mejorPuntaje) {
        mejor = candidato;
        mejorPuntaje = puntaje;
      }
    }
    if (!mejor) break;
    elegidos.push(mejor.texto);
    mejor.ids.forEach((id) => pendientes.delete(id));
  }
  // Sin coincidencias, los primeros logros siguen siendo mejor carta que ninguno.
  return elegidos.length ? elegidos : logros.slice(0, Math.min(2, maximo));
}

/** Une en español: "a, b y c", con "e" antes del sonido i ("Java e inglés"). */
export function unir(partes: string[]): string {
  if (partes.length < 2) return partes.join('');
  const ultima = partes[partes.length - 1];
  const conjuncion = /^(?:i|í|hi(?!e))/i.test(ultima) ? 'e' : 'y';
  return `${partes.slice(0, -1).join(', ')} ${conjuncion} ${ultima}`;
}

export function textoAnios(anios: number): string {
  if (anios < 1) {
    const meses = Math.round(anios * 12);
    return meses === 1 ? '1 mes' : `${meses} meses`;
  }
  return anios === 1 ? '1 año' : `${String(anios).replace('.', ',')} años`;
}

export function asunto(perfil: Perfil, destino: Destino): string {
  return ['Postulación', destino.cargo.trim(), perfil.nombre.trim()].filter(Boolean).join(' - ');
}

export interface OpcionesCarta {
  tono: Tono;
  /** Reconoce con franqueza los requisitos obligatorios que faltan. */
  mencionarFaltantes: boolean;
}

export function redactar(
  perfil: Perfil,
  destino: Destino,
  comparacion: Comparacion,
  { tono, mencionarFaltantes }: OpcionesCarta,
): string {
  const cargo = destino.cargo.trim();
  const empresa = destino.empresa.trim();
  const contacto = destino.contacto.trim();
  const puesto = `${cargo ? `la vacante de ${cargo}` : 'la vacante publicada'}${empresa ? ` en ${empresa}` : ''}`;
  const habilidades = unir(
    comparacion.cumple.slice(0, MAX_HABILIDADES_EN_CARTA).map((r) => r.habilidad.nombre),
  );
  const logros = elegirLogros(listarLogros(perfil), comparacion.cumple, tono === 'breve' ? 1 : 3);
  const faltantes = mencionarFaltantes
    ? unir(comparacion.falta.filter((r) => r.obligatorio).map((r) => r.habilidad.nombre))
    : '';

  const titulo = perfil.titulo.trim();
  const anios = aniosValidos(perfil);
  const experiencia = anios ? `${textoAnios(anios)} de experiencia` : '';
  const presentacion = [
    titulo && `Mi perfil es ${titulo}`,
    experiencia && (titulo ? `con ${experiencia}` : `Tengo ${experiencia}`),
  ]
    .filter(Boolean)
    .join(', ');

  const parrafos: string[] = [];
  if (tono === 'formal') {
    parrafos.push(
      contacto
        ? `Reciba un cordial saludo, ${contacto}:`
        : `Respetado equipo de selección${empresa ? ` de ${empresa}` : ''}:`,
      frase(`Me dirijo a ustedes para presentar mi postulación a ${puesto}`, presentacion),
    );
    if (habilidades)
      parrafos.push(`De los requisitos de la vacante, cuento con conocimientos en ${habilidades}.`);
  } else {
    parrafos.push(
      contacto ? `Hola, ${contacto}:` : `Hola, equipo${empresa ? ` de ${empresa}` : ''}:`,
      frase(`Quiero postularme a ${puesto}`, presentacion),
    );
    if (habilidades) parrafos.push(`De lo que buscan, manejo ${habilidades}.`);
  }

  if (logros.length === 1) parrafos.push(`Un ejemplo de mi trabajo: ${conPunto(logros[0])}`);
  else if (logros.length) {
    parrafos.push(
      `Algunos ejemplos de mi trabajo:\n${logros.map((l) => `- ${conPunto(l)}`).join('\n')}`,
    );
  }
  if (faltantes) {
    parrafos.push(
      `Aún no tengo experiencia con ${faltantes}, y tengo toda la disposición para aprenderlo.`,
    );
  }

  if (tono === 'formal') {
    parrafos.push(
      'Agradezco su tiempo y quedo a su disposición para ampliar esta información en una entrevista.',
      'Atentamente,',
    );
  } else if (tono === 'cercano') {
    parrafos.push(
      'Me encantaría conversar con ustedes y contarles más en una entrevista. ¡Gracias por su tiempo!',
      'Saludos,',
    );
  } else {
    parrafos.push('Estaré pendiente de sus comentarios.', 'Saludos,');
  }

  const firma = [perfil.nombre, perfil.telefono, perfil.correo, perfil.enlace]
    .map((d) => d.trim())
    .filter(Boolean);
  if (firma.length) parrafos[parrafos.length - 1] += `\n${firma.join('\n')}`;
  return parrafos.join('\n\n');
}

function conPunto(texto: string): string {
  return /[.!?]$/.test(texto) ? texto : `${texto}.`;
}

function frase(...oraciones: string[]): string {
  return oraciones.filter(Boolean).map(conPunto).join(' ');
}

export function enlaceCorreo(para: string | null, asuntoCorreo: string, cuerpo: string): string {
  // En mailto los saltos de línea van como CRLF (RFC 6068).
  const texto = encodeURIComponent(cuerpo.replace(/\r?\n/g, '\r\n'));
  return `mailto:${encodeURIComponent(para ?? '').replace('%40', '@')}?subject=${encodeURIComponent(asuntoCorreo)}&body=${texto}`;
}
