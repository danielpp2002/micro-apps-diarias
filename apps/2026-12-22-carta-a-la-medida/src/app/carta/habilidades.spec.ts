import { detectarHabilidades, HABILIDADES, normalizar } from './habilidades';

const nombres = (texto: string) => detectarHabilidades(texto).map((h) => h.nombre);

describe('detectarHabilidades', () => {
  it.each([
    ['JavaScript no es Java', 'Experiencia en JavaScript', ['JavaScript']],
    ['Java con versión', 'Java 17 y Spring', ['Java', 'Spring Boot']],
    ['SQL Server no cuenta también como SQL', 'Bases de datos SQL Server', ['SQL Server']],
    ['SQL Server y SQL por separado', 'SQL Server. Consultas SQL', ['SQL Server', 'SQL']],
    ['React Native no es React', 'React Native', ['React Native']],
    ['ASP.NET Core es .NET', 'ASP.NET Core', ['.NET']],
    [
      'símbolos en el nombre',
      'C#/.NET, Node.js, CI/CD',
      ['C#', '.NET', 'Node.js', 'integración continua'],
    ],
    ['tildes y mayúsculas', 'INGLÉS y metodologías ágiles', ['inglés', 'metodologías ágiles']],
    ['nada dentro de otras palabras', 'Excelente reacción, digital', []],
    ['texto vacío', '', []],
  ])('%s', (_caso, texto, esperado) => {
    expect(nombres(texto)).toEqual(esperado);
  });

  it('no repite una habilidad nombrada de varias formas', () => {
    expect(nombres('React, ReactJS y React.js')).toEqual(['React']);
  });

  it('el catálogo no tiene ids ni alias repetidos, y todo alias está normalizado', () => {
    const alias = HABILIDADES.flatMap((h) => h.alias);
    expect(new Set(alias).size).toBe(alias.length);
    expect(new Set(HABILIDADES.map((h) => h.id)).size).toBe(HABILIDADES.length);
    expect(alias.map(normalizar)).toEqual(alias);
  });

  it('cada alias se reconoce como su propia habilidad', () => {
    for (const h of HABILIDADES) for (const a of h.alias) expect(nombres(a)).toEqual([h.nombre]);
  });
});
