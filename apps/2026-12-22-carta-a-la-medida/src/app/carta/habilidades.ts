export interface Habilidad {
  id: string;
  nombre: string;
  /** Formas de escribirla, ya sin tildes y en minúscula. */
  alias: string[];
}

export const HABILIDADES: readonly Habilidad[] = [
  { id: 'java', nombre: 'Java', alias: ['java'] },
  { id: 'spring', nombre: 'Spring Boot', alias: ['spring boot', 'springboot', 'spring'] },
  { id: 'csharp', nombre: 'C#', alias: ['c#', 'c sharp', 'csharp'] },
  {
    id: 'dotnet',
    nombre: '.NET',
    alias: ['asp.net core', 'asp.net', '.net core', '.net framework', '.net', 'dotnet', 'net core'],
  },
  { id: 'ef', nombre: 'Entity Framework', alias: ['entity framework core', 'entity framework'] },
  { id: 'python', nombre: 'Python', alias: ['python'] },
  { id: 'php', nombre: 'PHP', alias: ['php'] },
  { id: 'laravel', nombre: 'Laravel', alias: ['laravel'] },
  { id: 'javascript', nombre: 'JavaScript', alias: ['javascript', 'java script'] },
  { id: 'typescript', nombre: 'TypeScript', alias: ['typescript', 'type script'] },
  { id: 'angular', nombre: 'Angular', alias: ['angular'] },
  { id: 'react-native', nombre: 'React Native', alias: ['react native'] },
  { id: 'react', nombre: 'React', alias: ['react.js', 'reactjs', 'react'] },
  { id: 'vue', nombre: 'Vue', alias: ['vue.js', 'vuejs', 'vue'] },
  { id: 'node', nombre: 'Node.js', alias: ['node.js', 'nodejs', 'node'] },
  { id: 'html', nombre: 'HTML', alias: ['html5', 'html'] },
  { id: 'css', nombre: 'CSS', alias: ['css3', 'css', 'sass', 'scss'] },
  {
    id: 'rest',
    nombre: 'API REST',
    alias: [
      'apis restful',
      'api restful',
      'apis rest',
      'api rest',
      'rest apis',
      'rest api',
      'restful',
    ],
  },
  { id: 'microservicios', nombre: 'microservicios', alias: ['microservicios', 'microservices'] },
  {
    id: 'sqlserver',
    nombre: 'SQL Server',
    alias: ['microsoft sql server', 'sql server', 'sqlserver'],
  },
  { id: 'mysql', nombre: 'MySQL', alias: ['mysql'] },
  { id: 'postgres', nombre: 'PostgreSQL', alias: ['postgresql', 'postgres'] },
  { id: 'oracle', nombre: 'Oracle', alias: ['pl/sql', 'plsql', 'oracle'] },
  { id: 'mongodb', nombre: 'MongoDB', alias: ['mongodb', 'mongo'] },
  { id: 'sql', nombre: 'SQL', alias: ['sql'] },
  { id: 'git', nombre: 'Git', alias: ['github', 'gitlab', 'git'] },
  { id: 'docker', nombre: 'Docker', alias: ['docker'] },
  { id: 'kubernetes', nombre: 'Kubernetes', alias: ['kubernetes', 'k8s'] },
  { id: 'azure', nombre: 'Azure', alias: ['azure devops', 'azure'] },
  { id: 'aws', nombre: 'AWS', alias: ['amazon web services', 'aws'] },
  {
    id: 'ci',
    nombre: 'integración continua',
    alias: ['ci/cd', 'ci / cd', 'integracion continua', 'github actions', 'jenkins'],
  },
  { id: 'selenium', nombre: 'Selenium', alias: ['selenium webdriver', 'selenium'] },
  { id: 'playwright', nombre: 'Playwright', alias: ['playwright'] },
  { id: 'cypress', nombre: 'Cypress', alias: ['cypress'] },
  { id: 'postman', nombre: 'Postman', alias: ['postman'] },
  { id: 'jmeter', nombre: 'JMeter', alias: ['jmeter'] },
  {
    id: 'pruebas-unitarias',
    nombre: 'pruebas unitarias',
    alias: [
      'pruebas unitarias',
      'unit testing',
      'unit tests',
      'junit',
      'xunit',
      'nunit',
      'jest',
      'vitest',
    ],
  },
  {
    id: 'pruebas-automatizadas',
    nombre: 'automatización de pruebas',
    alias: [
      'automatizacion de pruebas',
      'pruebas automatizadas',
      'pruebas automaticas',
      'test automation',
    ],
  },
  {
    id: 'pruebas-funcionales',
    nombre: 'pruebas funcionales',
    alias: ['pruebas funcionales', 'pruebas manuales', 'casos de prueba', 'functional testing'],
  },
  { id: 'jira', nombre: 'Jira', alias: ['jira'] },
  {
    id: 'agil',
    nombre: 'metodologías ágiles',
    alias: ['metodologias agiles', 'metodologia agil', 'scrum', 'kanban', 'agile'],
  },
  { id: 'ingles', nombre: 'inglés', alias: ['ingles', 'english'] },
];

const POR_ALIAS = new Map(HABILIDADES.flatMap((h) => h.alias.map((a) => [a, h] as const)));

/**
 * Un solo patrón con todos los alias, del más largo al más corto: así "SQL Server" se consume
 * completo y no cuenta también como "SQL". Los bordes evitan hallar "Java" dentro de "JavaScript".
 */
const PATRON = new RegExp(
  `(?<![\\p{L}\\p{N}])(?:${[...POR_ALIAS.keys()]
    .sort((a, b) => b.length - a.length)
    .map((a) => a.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))
    .join('|')})(?![\\p{L}\\p{N}])`,
  'gu',
);

export function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export interface Mencion {
  habilidad: Habilidad;
  inicio: number;
  fin: number;
}

/** Menciones en orden de aparición. Recibe texto ya normalizado. */
export function buscarMenciones(normalizado: string): Mencion[] {
  return [...normalizado.matchAll(PATRON)].map((m) => ({
    habilidad: POR_ALIAS.get(m[0])!,
    inicio: m.index,
    fin: m.index + m[0].length,
  }));
}

/** Habilidades distintas de un texto libre, en orden de aparición. */
export function detectarHabilidades(texto: string): Habilidad[] {
  return [...new Set(buscarMenciones(normalizar(texto)).map((m) => m.habilidad))];
}
