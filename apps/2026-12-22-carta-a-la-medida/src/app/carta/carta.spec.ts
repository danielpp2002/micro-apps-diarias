import { PERFIL_VACIO } from './almacen.service';
import {
  asunto,
  comparar,
  elegirLogros,
  enlaceCorreo,
  OpcionesCarta,
  Perfil,
  redactar,
  textoAnios,
  unir,
} from './carta';
import { analizarVacante } from './vacante';

const perfil: Perfil = {
  ...PERFIL_VACIO,
  nombre: 'Laura Ejemplo',
  titulo: 'desarrollo web junior',
  correo: 'laura@example.com',
  anios: 1,
  habilidades: 'Java, SQL, Git',
  logros: '- Hice una API REST en Java\n\n• Armé un panel en Angular',
};
const destino = { empresa: 'Acme', cargo: 'Desarrollador Java', contacto: '' };
const opciones: OpcionesCarta = { tono: 'formal', mencionarFaltantes: false };

function carta(
  vacante: string,
  cambios: Partial<OpcionesCarta> = {},
  p = perfil,
  d = destino,
): string {
  return redactar(p, d, comparar(p, analizarVacante(vacante)), { ...opciones, ...cambios });
}

describe('comparar', () => {
  it('pesa el doble lo obligatorio y cuenta lo que respaldan los logros', () => {
    // Java (2) + Angular (2, sale de un logro) de Java, Angular, Docker (2) y AWS (1) = 4/7
    const r = comparar(perfil, analizarVacante('Java, Angular y Docker. AWS es un plus'));
    expect(r.cumple.map((x) => x.habilidad.id)).toEqual(['java', 'angular']);
    expect(r.falta.map((x) => x.habilidad.id)).toEqual(['docker', 'aws']);
    expect(r.porcentaje).toBe(57);
  });

  it('sin requisitos reconocidos no inventa un porcentaje', () => {
    expect(comparar(perfil, analizarVacante('Buscamos gente con ganas')).porcentaje).toBeNull();
  });

  it.each([
    [1, false],
    [0.5, true],
    [null, false],
    [-3, false],
  ])('con %s años frente a 1 pedido, faltaExperiencia es %s', (anios, esperado) => {
    const vacante = analizarVacante('1 año de experiencia');
    expect(comparar({ ...perfil, anios }, vacante).faltaExperiencia).toBe(esperado);
  });
});

describe('elegirLogros', () => {
  const requisitos = analizarVacante('Java, SQL y Angular').requisitos;

  it('prefiere cubrir requisitos distintos antes que repetir el mismo', () => {
    const logros = ['Servicio en Java', 'Java con SQL', 'Otro en Java', 'Panel en Angular'];
    expect(elegirLogros(logros, requisitos, 3)).toEqual(['Java con SQL', 'Panel en Angular']);
  });

  it('respeta el máximo', () => {
    expect(elegirLogros(['Java', 'SQL', 'Angular'], requisitos, 1)).toEqual(['Java']);
  });

  it('sin coincidencias usa los dos primeros', () => {
    expect(elegirLogros(['a', 'b', 'c'], requisitos, 3)).toEqual(['a', 'b']);
  });
});

describe('unir', () => {
  it.each([
    [[], ''],
    [['Java'], 'Java'],
    [['Java', 'SQL'], 'Java y SQL'],
    [['Java', 'SQL', 'inglés'], 'Java, SQL e inglés'],
    [['agua', 'hielo'], 'agua y hielo'],
  ])('%j', (partes, esperado) => {
    expect(unir(partes)).toBe(esperado);
  });
});

it.each([
  [0.5, '6 meses'],
  [1 / 12, '1 mes'],
  [1, '1 año'],
  [1.5, '1,5 años'],
  [3, '3 años'],
])('textoAnios(%s) es %s', (anios, esperado) => {
  expect(textoAnios(anios)).toBe(esperado);
});

describe('redactar', () => {
  it('arma la carta formal completa', () => {
    expect(carta('Java, SQL y Angular')).toBe(
      [
        'Respetado equipo de selección de Acme:',
        'Me dirijo a ustedes para presentar mi postulación a la vacante de Desarrollador Java en Acme. Mi perfil es desarrollo web junior, con 1 año de experiencia.',
        'De los requisitos de la vacante, cuento con conocimientos en Java, SQL y Angular.',
        'Algunos ejemplos de mi trabajo:\n- Hice una API REST en Java.\n- Armé un panel en Angular.',
        'Agradezco su tiempo y quedo a su disposición para ampliar esta información en una entrevista.',
        'Atentamente,\nLaura Ejemplo\nlaura@example.com',
      ].join('\n\n'),
    );
  });

  it.each(['formal', 'cercano', 'breve'] as const)(
    'en tono %s nunca afirma saber lo que falta',
    (tono) => {
      const texto = carta('Java, Kubernetes y Python', { tono });
      expect(texto).toContain('Java');
      expect(texto).not.toMatch(/Kubernetes|Python/);
    },
  );

  it('si se pide, reconoce solo los faltantes obligatorios', () => {
    const texto = carta('Java y Kubernetes. AWS es un plus', { mencionarFaltantes: true });
    expect(texto).toContain('Aún no tengo experiencia con Kubernetes,');
    expect(texto).not.toContain('AWS');
  });

  it('el correo breve usa un solo logro y saluda al contacto', () => {
    const texto = carta('Java y Angular', { tono: 'breve' }, perfil, {
      ...destino,
      contacto: 'Marta',
    });
    expect(texto).toMatch(/^Hola, Marta:/);
    expect(texto).toContain('Un ejemplo de mi trabajo: Hice una API REST en Java.');
    expect(texto).not.toContain('panel');
  });

  it.each([-3, 61])('omite %s años de experiencia, que el formulario marca como error', (anios) => {
    expect(carta('Java', {}, { ...perfil, anios })).not.toContain('de experiencia');
  });

  it('con todo vacío no deja huecos ni textos rotos', () => {
    const texto = carta('', {}, PERFIL_VACIO, { empresa: ' ', cargo: '', contacto: '' });
    expect(texto).toContain('a la vacante publicada.');
    expect(texto).not.toMatch(/undefined|null|NaN| {2}|\n{3}/);
  });
});

describe('correo', () => {
  it('codifica asunto y cuerpo con saltos CRLF', () => {
    const url = enlaceCorreo('rrhh@example.com', 'C# & más', 'Hola\nChao');
    expect(url).toBe('mailto:rrhh@example.com?subject=C%23%20%26%20m%C3%A1s&body=Hola%0D%0AChao');
  });

  it('el asunto omite lo que falte', () => {
    expect(asunto(perfil, destino)).toBe('Postulación - Desarrollador Java - Laura Ejemplo');
    expect(asunto(perfil, { ...destino, cargo: '' })).toBe('Postulación - Laura Ejemplo');
  });
});
