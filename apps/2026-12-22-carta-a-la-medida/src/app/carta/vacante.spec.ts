import { analizarVacante } from './vacante';

function requisitos(texto: string) {
  const { requisitos } = analizarVacante(texto);
  return {
    obligatorios: requisitos.filter((r) => r.obligatorio).map((r) => r.habilidad.nombre),
    deseables: requisitos.filter((r) => !r.obligatorio).map((r) => r.habilidad.nombre),
  };
}

describe('requisitos obligatorios y deseables', () => {
  it.each([
    [
      'paréntesis: solo la habilidad pegada',
      'Java, SQL y Docker (deseable)',
      ['Java', 'SQL'],
      ['Docker'],
    ],
    [
      'marca en medio: lo que viene después',
      'Java y SQL, deseable Docker y AWS',
      ['Java', 'SQL'],
      ['Docker', 'AWS'],
    ],
    ['marca al final: toda la frase', 'Java. Docker es un plus', ['Java'], ['Docker']],
    ['en inglés', 'React required. Nice to have: AWS', ['React'], ['AWS']],
    ['sin marcas', 'Angular y Git', ['Angular', 'Git'], []],
  ])('%s', (_caso, texto, obligatorios, deseables) => {
    expect(requisitos(texto)).toEqual({ obligatorios, deseables });
  });

  it('una sección "Deseables:" aplica hasta el siguiente título', () => {
    const texto = 'Requisitos:\n- Java\n\nDeseables:\n- Docker\n- Azure\n\nHerramientas:\n- Git';
    expect(requisitos(texto)).toEqual({
      obligatorios: ['Java', 'Git'],
      deseables: ['Docker', 'Azure'],
    });
  });

  it('"Deseable: X" en una línea no contagia a las siguientes', () => {
    expect(requisitos('Deseable: Docker\nJava')).toEqual({
      obligatorios: ['Java'],
      deseables: ['Docker'],
    });
  });

  it('si aparece como deseable y como requisito, es requisito', () => {
    expect(requisitos('Docker es un plus.\nManejo de Docker')).toEqual({
      obligatorios: ['Docker'],
      deseables: [],
    });
  });

  it('ignora tecnologías dentro de correos y enlaces', () => {
    expect(requisitos('Escribe a java@react.com o mira https://angular.dev/docker')).toEqual({
      obligatorios: [],
      deseables: [],
    });
  });
});

describe('años de experiencia', () => {
  it.each([
    ['Mínimo 2 años de experiencia', 2],
    ['Experiencia de dos (2) años', 2],
    ['Experiencia de 1 a 3 años en desarrollo', 1],
    ['1,5 años de experiencia', 1.5],
    ['Experiencia de 2.5 años', 2.5],
    ['Experiencia de 1,5 a 3 años', 1.5],
    ['Java 17,2 años de experiencia', 2],
    ['3+ years of experience', 3],
    ['Experiencia mínima de 6 meses', 0.5],
    ['2 años de experiencia, 1 año con experiencia en React', 2],
    ['Ser mayor de 18 años', null],
    ['Somos una empresa con 20 años de experiencia', null],
    ['Sin experiencia', null],
  ])('%s', (texto, esperado) => {
    expect(analizarVacante(texto).aniosPedidos).toBe(esperado);
  });
});

it('encuentra el correo de contacto sin el punto final', () => {
  expect(analizarVacante('Enviar a Seleccion.TI@example.com.co.').correo).toBe(
    'Seleccion.TI@example.com.co',
  );
  expect(analizarVacante('Sin correo').correo).toBeNull();
});
