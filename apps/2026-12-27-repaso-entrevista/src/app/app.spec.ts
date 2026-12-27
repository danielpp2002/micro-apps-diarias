import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from './app';
import { appConfig } from './app.config';
import { RELOJ } from './estado/estudio';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let raiz: HTMLElement;
  let ahora: Date;

  beforeEach(() => {
    localStorage.clear();
    ahora = new Date(2026, 11, 27, 9, 0);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    fixture.nativeElement.remove();
  });

  async function abrir(ruta = '/'): Promise<void> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [...appConfig.providers, { provide: RELOJ, useValue: () => ahora }],
    });
    fixture = TestBed.createComponent(App);
    raiz = fixture.nativeElement;
    // El foco solo funciona con el elemento dentro del documento.
    document.body.append(raiz);
    await ir(ruta);
  }

  async function ir(ruta: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(ruta);
    await fixture.whenStable();
  }

  async function pulsar(nombre: string): Promise<void> {
    const boton = [...raiz.querySelectorAll<HTMLElement>('button, a')].find(
      (b) => (b.getAttribute('aria-label') ?? b.textContent!.trim()) === nombre,
    );
    if (!boton) throw new Error(`No existe el botón o enlace "${nombre}"`);
    boton.click();
    await fixture.whenStable();
  }

  function campo<T extends HTMLElement = HTMLInputElement>(etiqueta: string): T {
    const label = [...raiz.querySelectorAll('label')].find((l) =>
      l.textContent!.trim().startsWith(etiqueta),
    );
    if (!label) throw new Error(`No existe el campo "${etiqueta}"`);
    return label.querySelector<T>('input, select')!;
  }

  async function escribir(etiqueta: string, valor: string): Promise<void> {
    const elemento = campo(etiqueta);
    elemento.value = valor;
    elemento.dispatchEvent(new Event('input'));
    elemento.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  async function responder(cantidad: number | 'todos'): Promise<void> {
    await pulsar('Ver puntos clave');
    const casillas = [...raiz.querySelectorAll<HTMLInputElement>('.punto input')];
    casillas.slice(0, cantidad === 'todos' ? undefined : cantidad).forEach((c) => c.click());
    await fixture.whenStable();
    await pulsar('Guardar y seguir');
  }

  const texto = (selector: string) => raiz.querySelector(selector)?.textContent!.trim();
  const cifra = (id: string) => texto(`[data-testid=${id}]`);
  const titulo = () => texto('h1');

  it('la primera vez propone 5 preguntas nuevas', async () => {
    await abrir();
    expect(cifra('nuevas')).toBe('5');
    expect(cifra('repasos')).toBe('0');
    expect(cifra('cuenta')).toContain('Sin fecha de entrevista');
  });

  it('acelera el plan al poner una entrevista cercana', async () => {
    await abrir();
    await escribir('Fecha de la entrevista', '2026-12-31');
    expect(cifra('cuenta')).toBe('Faltan 4 días para tu entrevista.');
    expect(cifra('nuevas')).toBe('11');
  });

  it('solo pregunta los temas activos', async () => {
    await abrir();
    for (const t of ['Java', '.NET', 'Angular', 'React', 'HTTP', 'QA', 'Preguntas personales']) {
      campo(t).click();
    }
    await fixture.whenStable();
    expect(cifra('nuevas')).toBe('4');

    campo('SQL').click();
    await fixture.whenStable();
    expect(texto('.plan')).toContain('Elige al menos un tema');
  });

  it('esconde los puntos hasta pedirlos, guarda y pasa a la siguiente con el foco puesto', async () => {
    await abrir('/repaso');
    const primera = titulo();
    expect(raiz.querySelector('.punto')).toBeNull();

    await responder('todos');
    expect(texto('[role=status]')).toBe('Mencionaste 3 de 3 puntos. Vuelve mañana.');
    expect(titulo()).not.toBe(primera);
    expect(raiz.querySelector('.punto')).toBeNull();
    expect(document.activeElement).toBe(raiz.querySelector('h1'));
  });

  it('una pregunta fallada vuelve al final hasta que sale', async () => {
    await abrir('/repaso');
    const primera = titulo();
    await responder(0);
    expect(texto('[role=status]')).toContain('Volverá al final');

    for (let i = 0; i < 4; i++) await responder('todos');
    expect(titulo()).toBe(primera);

    // Es la única que queda: al fallarla otra vez se reinicia sin marcas.
    await responder(1);
    expect(titulo()).toBe(primera);
    await pulsar('Ver puntos clave');
    expect(raiz.querySelectorAll('.punto input:checked')).toHaveLength(0);
    raiz.querySelectorAll<HTMLInputElement>('.punto input').forEach((c) => c.click());
    await pulsar('Guardar y seguir');
    expect(titulo()).toBe('No hay preguntas pendientes');

    await ir('/');
    expect(texto('.plan')).toContain('El próximo repaso es mañana, con 5 preguntas.');
  });

  it('muestra lo que se olvidó y sigue ahí al volver a abrir', async () => {
    await abrir('/repaso');
    const pregunta = titulo();
    await responder(2);
    await abrir('/');
    expect(texto('.debiles strong')).toBe(pregunta);
    expect(raiz.querySelectorAll('.debiles li li')).toHaveLength(1);
    expect(texto('.avance .valor')).toBe('17 %');
  });

  it('busca sin importar tildes y filtra por tema', async () => {
    await abrir('/preguntas');
    await escribir('Buscar', 'INYECCION');
    expect(texto('main [role=status]')).toBe('1 pregunta');

    await escribir('Buscar', '');
    const select = campo<HTMLSelectElement>('Tema');
    select.value = 'qa';
    select.dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(texto('main [role=status]')).toBe('4 preguntas');
  });

  it('agrega, edita y borra una pregunta propia', async () => {
    const confirmar = vi.fn().mockReturnValue(true);
    vi.stubGlobal('confirm', confirmar);
    await abrir('/preguntas/nueva');
    await escribir('Pregunta', '  ¿Qué es un DTO?  ');
    await escribir('Punto 1', 'Transporta datos');
    await pulsar('Quitar punto 2');
    await pulsar('Guardar pregunta');
    await vi.waitFor(() => expect(texto('summary')).toBe('¿Qué es un DTO?'));
    expect(confirmar).not.toHaveBeenCalled();

    await pulsar('Editar: ¿Qué es un DTO?');
    await vi.waitFor(() => expect(titulo()).toBe('Editar pregunta'));
    expect(campo('Punto 1').value).toBe('Transporta datos');
    await escribir('Pregunta', '¿Para qué sirve un DTO?');
    await pulsar('Guardar pregunta');
    await vi.waitFor(() => expect(texto('summary')).toBe('¿Para qué sirve un DTO?'));

    await pulsar('Borrar: ¿Para qué sirve un DTO?');
    expect(texto('main [role=status]')).toBe('32 preguntas');
  });

  it('valida campos vacíos y puntos repetidos', async () => {
    await abrir('/preguntas/nueva');
    await escribir('Pregunta', '   ');
    await escribir('Punto 1', 'Igual');
    await escribir('Punto 2', ' igual ');
    await pulsar('Guardar pregunta');
    const errores = [...raiz.querySelectorAll('.error')].map((e) => e.textContent!.trim());
    expect(errores).toEqual(['Escribe la pregunta.', 'Hay puntos repetidos.']);
    expect(titulo()).toBe('Nueva pregunta');
  });

  it('pide confirmación antes de perder cambios', async () => {
    const confirmar = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirmar);
    await abrir('/preguntas/nueva');
    await escribir('Pregunta', 'Algo');

    await ir('/preguntas');
    expect(titulo()).toBe('Nueva pregunta');
    await ir('/preguntas');
    expect(titulo()).toBe('Preguntas');
  });

  it('no deja editar una pregunta del banco ni una que no existe', async () => {
    await abrir('/preguntas/java-inyeccion/editar');
    expect(titulo()).toBe('Esa pregunta no se puede editar');
    await ir('/preguntas/nada/editar');
    expect(titulo()).toBe('Esa pregunta no se puede editar');
  });

  it('una ruta desconocida lleva al inicio', async () => {
    await abrir('/no-existe');
    expect(titulo()).toBe('Hoy');
  });
});
