import { MAX_PARTICIPANTES, type Participante } from './reuniones';
import { ZONAS } from './zonas';

export const CLAVE_ALMACENAMIENTO = 'reunion-justa:v1';

export const EQUIPO_INICIAL: Participante[] = [
  { id: 'p1', nombre: 'Yo', zona: 'America/Bogota', inicio: 480, fin: 1020 },
  { id: 'p2', nombre: 'Líder técnico', zona: 'Europe/Madrid', inicio: 540, fin: 1080 },
  { id: 'p3', nombre: 'QA', zona: 'Asia/Kolkata', inicio: 600, fin: 1140 },
];

function esParticipante(dato: unknown): dato is Participante {
  if (typeof dato !== 'object' || dato === null) return false;
  const p = dato as Record<string, unknown>;
  // Un campo de hora vacío se guarda como null (JSON no tiene NaN), así que también se descarta aquí.
  return (
    typeof p.id === 'string' &&
    typeof p.nombre === 'string' &&
    typeof p.inicio === 'number' &&
    typeof p.fin === 'number' &&
    ZONAS.some((z) => z.zona === p.zona)
  );
}

export function cargarEquipo(): Participante[] {
  try {
    const datos: unknown = JSON.parse(localStorage.getItem(CLAVE_ALMACENAMIENTO) ?? 'null');
    if (
      Array.isArray(datos) &&
      datos.length > 0 &&
      datos.length <= MAX_PARTICIPANTES &&
      datos.every(esParticipante) &&
      new Set(datos.map((p) => p.id)).size === datos.length
    ) {
      return datos;
    }
  } catch {
    // Datos dañados o almacenamiento bloqueado: se empieza con el equipo de ejemplo.
  }
  return EQUIPO_INICIAL;
}

export function guardarEquipo(equipo: Participante[]): void {
  try {
    localStorage.setItem(CLAVE_ALMACENAMIENTO, JSON.stringify(equipo));
  } catch {
    // Sin almacenamiento la app sigue funcionando, solo que no recuerda el equipo.
  }
}
