export const TEMAS = [
  { id: 'java', nombre: 'Java y Spring' },
  { id: 'dotnet', nombre: '.NET y C#' },
  { id: 'angular', nombre: 'Angular' },
  { id: 'react', nombre: 'React' },
  { id: 'sql', nombre: 'SQL' },
  { id: 'web', nombre: 'HTTP y Git' },
  { id: 'qa', nombre: 'QA y pruebas' },
  { id: 'personal', nombre: 'Preguntas personales' },
] as const;

export type TemaId = (typeof TEMAS)[number]['id'];

export interface Tarjeta {
  id: string;
  tema: TemaId;
  pregunta: string;
  /** Lo que una buena respuesta debe mencionar. */
  puntos: string[];
}

export function esTema(valor: unknown): valor is TemaId {
  return TEMAS.some((t) => t.id === valor);
}

export function nombreTema(id: TemaId): string {
  return TEMAS.find((t) => t.id === id)!.nombre;
}
