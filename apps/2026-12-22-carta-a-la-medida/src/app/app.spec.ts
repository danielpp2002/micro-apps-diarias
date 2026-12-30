import { ComponentFixture, TestBed } from '@angular/core/testing';
import { App } from './app';
import { ALMACEN, CLAVE_PERFIL } from './carta/almacen.service';

describe('App (carta a la medida)', () => {
  let fixture: ComponentFixture<App>;
  let raiz: HTMLElement;

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  async function iniciar(almacen?: Partial<Storage>): Promise<void> {
    TestBed.configureTestingModule({
      imports: [App],
      providers: almacen ? [{ provide: ALMACEN, useValue: almacen }] : [],
    });
    fixture = TestBed.createComponent(App);
    raiz = fixture.nativeElement;
    await fixture.whenStable();
  }

  function campo(etiqueta: string): HTMLInputElement | HTMLTextAreaElement {
    const label = [...raiz.querySelectorAll('label')].find((l) =>
      l.textContent!.trim().startsWith(etiqueta),
    );
    if (!label) throw new Error(`No existe el campo ${etiqueta}`);
    return label.querySelector('input, textarea')!;
  }

  async function escribir(etiqueta: string, valor: string): Promise<void> {
    const elemento = campo(etiqueta);
    elemento.value = valor;
    elemento.dispatchEvent(new Event('input'));
    elemento.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  }

  async function pulsar(texto: string): Promise<void> {
    [...raiz.querySelectorAll('button')].find((b) => b.textContent!.trim() === texto)!.click();
    await fixture.whenStable();
  }

  const carta = () => campo('Texto de la carta').value;
  const lista = (nombre: string) =>
    [...raiz.querySelectorAll(`ul[aria-label="${nombre}"] li`)].map((li) =>
      li.textContent!.replace(/\s+/g, ' ').trim(),
    );
  const estado = () => raiz.querySelector('[role=status]')!.textContent;

  it('compara la vacante con el perfil y actualiza la carta al escribir', async () => {
    await iniciar();
    await escribir('Texto de la vacante', 'Requisitos: Java y Docker. 2 años de experiencia');
    await escribir('Habilidades', 'Java');
    await escribir('Años', '1');

    expect(raiz.querySelector('[data-testid=porcentaje]')!.textContent).toBe('50 %');
    expect(lista('Requisitos que cumples')).toEqual(['Java']);
    expect(lista('Requisitos que te faltan')).toEqual(['Docker']);
    expect(raiz.querySelector('[data-testid=experiencia]')!.textContent).toContain(
      'menos de lo pedido',
    );
    expect(carta()).toContain('conocimientos en Java.');
  });

  it('cambia el tono y reconoce faltantes', async () => {
    await iniciar();
    await escribir('Texto de la vacante', 'Docker');
    campo('Cercano').click();
    campo('Reconocer').click();
    await fixture.whenStable();
    expect(carta()).toMatch(/^Hola, equipo:/);
    expect(carta()).toContain('Aún no tengo experiencia con Docker');
  });

  it('conserva la edición a mano aunque cambie el formulario, y permite volver', async () => {
    await iniciar();
    await escribir('Texto de la carta', 'Mi versión');
    await escribir('Empresa', 'Acme');
    expect(carta()).toBe('Mi versión');

    await pulsar('Volver a la generada');
    expect(carta()).toContain('Acme');
  });

  it('recuerda el perfil pero no la vacante', async () => {
    await iniciar();
    await escribir('Nombre', 'Laura');
    await escribir('Texto de la vacante', 'Java');
    TestBed.resetTestingModule();

    await iniciar();
    expect(campo('Nombre').value).toBe('Laura');
    expect(campo('Texto de la vacante').value).toBe('');
  });

  it.each(['{dañado', '"texto"', '{"nombre": 5, "anios": "x"}'])(
    'arranca con datos guardados inválidos: %s',
    async (dato) => {
      localStorage.setItem(CLAVE_PERFIL, dato);
      await iniciar();
      expect(campo('Nombre').value).toBe('');
      expect(campo('Años').value).toBe('');
    },
  );

  it('avisa si el navegador no deja guardar', async () => {
    await iniciar({
      getItem: () => null,
      setItem: () => {
        throw new Error('sin espacio');
      },
    });
    expect(estado()).toContain('no permite guardar');
  });

  it('el ejemplo llena todo y prepara el correo para quien publica', async () => {
    await iniciar();
    await pulsar('Cargar ejemplo');
    expect(campo('Nombre').value).toBe('Laura Ejemplo');
    expect(lista('Requisitos que te faltan')).toEqual([
      'Entity Framework',
      'Docker deseable',
      'Azure deseable',
    ]);
    expect(raiz.querySelector<HTMLAnchorElement>('a.boton')!.href).toMatch(
      /^mailto:seleccion@example\.com\?subject=Postulaci/,
    );
  });

  it.each([
    ['Nombre', 'Mi nombre'],
    ['Teléfono', '311 111 1111'],
    ['Años', '0'],
  ])('el ejemplo no pisa un perfil que solo tiene %s', async (etiqueta, valor) => {
    await iniciar();
    await escribir(etiqueta, valor);
    await pulsar('Cargar ejemplo');
    expect(campo(etiqueta).value).toBe(valor);
    expect(campo('Empresa').value).toBe('Empresa Ficticia S.A.S.');
  });

  it('valida correo, enlace y nombre', async () => {
    await iniciar();
    await escribir('Correo', 'no-es-correo');
    await escribir('Portafolio', 'javascript:alert(1)');
    await escribir('Nombre', '');
    const errores = [...raiz.querySelectorAll('.error')].map((e) => e.textContent);
    expect(errores).toHaveLength(3);
  });

  it('copia la carta visible y avisa si no se puede', async () => {
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('sin permiso'));
    await iniciar();
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await escribir('Texto de la carta', 'Mi versión');

    await pulsar('Copiar carta');
    expect(writeText).toHaveBeenCalledWith('Mi versión');
    await vi.waitFor(() => expect(estado()).toBe('Carta copiada.'));

    await pulsar('Copiar carta');
    await vi.waitFor(() => expect(estado()).toContain('No se pudo copiar'));
  });

  describe('en el ecosistema', () => {
    afterEach(() => history.replaceState(null, '', '/'));
    const enlaceTablero = () =>
      [...raiz.querySelectorAll('a')]
        .find((a) => a.textContent!.trim() === 'Registrar en el tablero')
        ?.getAttribute('href');

    it('recibe empresa y cargo, y ofrece registrar la postulación', async () => {
      history.replaceState(null, '', '/apps/carta/?empresa=Acme&cargo=QA');
      await iniciar();
      expect(campo('Empresa').value).toBe('Acme');
      expect(location.search).toBe('');
      expect(estado()).toContain('Pega el texto de la vacante');
      expect(enlaceTablero()).toBe('/apps/tablero/?empresa=Acme&cargo=QA');

      await escribir('Cargo', ' ');
      expect(enlaceTablero()).toBeUndefined();
    });

    it('abierta sola no ofrece el tablero', async () => {
      await iniciar();
      await escribir('Empresa', 'Acme');
      await escribir('Cargo', 'QA');
      expect(enlaceTablero()).toBeUndefined();
    });
  });
});
