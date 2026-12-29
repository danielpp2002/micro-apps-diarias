import { CdkDropList } from '@angular/cdk/drag-drop';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { App } from './app';
import { CLAVE_ALMACENAMIENTO, HOY } from './postulaciones/postulaciones.service';

describe('App (tablero de postulaciones)', () => {
  let fixture: ComponentFixture<App>;
  let raiz: HTMLElement;

  async function iniciar(): Promise<void> {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: HOY, useValue: () => '2026-12-16' }],
    });
    fixture = TestBed.createComponent(App);
    raiz = fixture.nativeElement;
    await fixture.whenStable();
  }

  function campo<T extends HTMLInputElement | HTMLSelectElement>(etiqueta: string): T {
    const label = [...raiz.querySelectorAll('label')].find((l) =>
      l.textContent!.trim().startsWith(etiqueta),
    );
    if (!label) throw new Error(`No existe el campo ${etiqueta}`);
    return label.querySelector('input, select') as T;
  }

  function escribir(etiqueta: string, valor: string): void {
    const elemento = campo(etiqueta);
    elemento.value = valor;
    elemento.dispatchEvent(new Event(elemento.tagName === 'SELECT' ? 'change' : 'input'));
  }

  async function enviar(): Promise<void> {
    raiz.querySelector('form')!.dispatchEvent(new Event('submit'));
    await fixture.whenStable();
  }

  function columna(nombre: string): HTMLElement {
    return raiz.querySelector(`section[aria-label="${nombre}"]`)!;
  }

  function cargos(nombre: string): string[] {
    return [...columna(nombre).querySelectorAll('h3')].map((h) => h.textContent!.trim());
  }

  async function agregar(empresa: string, cargo: string, extra: Record<string, string> = {}) {
    escribir('Empresa', empresa);
    escribir('Cargo', cargo);
    for (const [etiqueta, valor] of Object.entries(extra)) escribir(etiqueta, valor);
    await enviar();
  }

  beforeEach(() => localStorage.clear());

  it('muestra las cinco columnas vacías y el resumen en cero', async () => {
    await iniciar();

    const titulos = [...raiz.querySelectorAll('.columna h2')].map((h) =>
      h.childNodes[0].textContent!.trim(),
    );
    expect(titulos).toEqual(['Postulado', 'Entrevista', 'Prueba técnica', 'Oferta', 'Descartado']);
    expect(raiz.querySelector('[data-testid="total"]')!.textContent).toBe('0');
    expect(raiz.querySelectorAll('.vacio')).toHaveLength(5);
  });

  it('no agrega si faltan empresa o cargo y muestra los errores', async () => {
    await iniciar();

    await enviar();

    expect(raiz.textContent).toContain('La empresa es obligatoria.');
    expect(raiz.textContent).toContain('El cargo es obligatorio.');
    expect(raiz.querySelector('[data-testid="total"]')!.textContent).toBe('0');
  });

  it('valida que el enlace sea http(s)', async () => {
    await iniciar();

    await agregar('Acme', 'QA Junior', { 'Enlace de la vacante': 'acme.com/empleo' });

    expect(raiz.textContent).toContain('Debe empezar por http:// o https://');
    expect(cargos('Postulado')).toEqual([]);
  });

  it('agrega una postulación en Postulado con su salario en pesos y limpia el formulario', async () => {
    await iniciar();

    await agregar('Acme', 'Desarrollador Angular', {
      'Salario mensual': '3500000',
      'Enlace de la vacante': 'https://acme.co/empleos/1',
    });

    expect(cargos('Postulado')).toEqual(['Desarrollador Angular']);
    const tarjeta = columna('Postulado').querySelector('.tarjeta')!;
    expect(tarjeta.textContent).toContain('Acme · Remoto');
    expect(tarjeta.textContent).toMatch(/\$\s?3\.500\.000/);
    expect(tarjeta.querySelector('a')!.getAttribute('href')).toBe('https://acme.co/empleos/1');
    expect(raiz.querySelector('[role="status"]')!.textContent).toContain('Agregada');
    expect(campo('Empresa').value).toBe('');
  });

  it('mueve una tarjeta con el selector "Mover a" y actualiza el resumen', async () => {
    await iniciar();
    await agregar('Acme', 'QA Junior');

    escribir('Mover a', 'entrevista');
    await fixture.whenStable();

    expect(cargos('Postulado')).toEqual([]);
    expect(cargos('Entrevista')).toEqual(['QA Junior']);
    expect(campo<HTMLSelectElement>('Mover a').value).toBe('entrevista');
    expect(raiz.querySelector('[data-testid="tasa"]')!.textContent).toBe('100%');
  });

  it('mueve una tarjeta al soltarla (drag and drop) en otra columna', async () => {
    await iniciar();
    await agregar('Acme', 'Desarrollador .NET');

    const listas = fixture.debugElement
      .queryAll(By.directive(CdkDropList))
      .map((d) => d.injector.get(CdkDropList));
    const [postulado, , , oferta] = listas;
    const item = { data: fixture.componentInstance['servicio'].postulaciones()[0] };
    oferta.dropped.emit({ previousContainer: postulado, container: oferta, item } as never);
    await fixture.whenStable();

    expect(cargos('Oferta')).toEqual(['Desarrollador .NET']);
    expect(raiz.querySelector('[data-testid="ofertas"]')!.textContent).toBe('1');
  });

  it('marca las postulaciones con 10 días o más sin respuesta', async () => {
    await iniciar();
    await agregar('Acme', 'Analista QA', { 'Fecha de postulación': '2026-12-02' });

    expect(columna('Postulado').querySelector('.aviso')!.textContent).toContain(
      '14 días sin cambios',
    );
    expect(raiz.querySelector('[data-testid="seguimiento"]')!.textContent).toBe('1');
  });

  it('filtra por texto y por modalidad', async () => {
    await iniciar();
    await agregar('Bancolombia', 'Analista QA', { Modalidad: 'hibrido' });
    await agregar('Rappi', 'Desarrollador React', { Modalidad: 'remoto' });

    escribir('Empresa o cargo', 'rappi');
    await fixture.whenStable();
    expect(cargos('Postulado')).toEqual(['Desarrollador React']);

    escribir('Empresa o cargo', '');
    const selects = [...raiz.querySelectorAll<HTMLSelectElement>('.herramientas select')];
    selects[0].value = 'hibrido';
    selects[0].dispatchEvent(new Event('change'));
    await fixture.whenStable();
    expect(cargos('Postulado')).toEqual(['Analista QA']);
  });

  it('elimina una tarjeta', async () => {
    await iniciar();
    await agregar('Acme', 'QA Junior');

    raiz.querySelector<HTMLButtonElement>('button[aria-label="Eliminar QA Junior"]')!.click();
    await fixture.whenStable();

    expect(cargos('Postulado')).toEqual([]);
    expect(raiz.querySelector('[role="status"]')!.textContent).toContain('Eliminada');
  });

  it('el selector de cada tarjeta muestra la etapa en la que está', async () => {
    localStorage.setItem(
      CLAVE_ALMACENAMIENTO,
      JSON.stringify([
        {
          id: 'x',
          empresa: 'Globant',
          cargo: 'QA',
          modalidad: 'remoto',
          salario: null,
          enlace: null,
          fechaPostulacion: '2026-12-10',
          etapa: 'prueba-tecnica',
          actualizada: '2026-12-12',
        },
      ]),
    );
    await iniciar();

    expect(columna('Prueba técnica').querySelector('select')!.value).toBe('prueba-tecnica');
  });

  it('conserva el tablero al recargar la página', async () => {
    await iniciar();
    await agregar('Acme', 'QA Junior');
    expect(localStorage.getItem(CLAVE_ALMACENAMIENTO)).toContain('QA Junior');

    TestBed.resetTestingModule();
    await iniciar();

    expect(cargos('Postulado')).toEqual(['QA Junior']);
  });

  it('muestra un error al importar un archivo que no es un respaldo', async () => {
    await iniciar();
    const input = raiz.querySelector<HTMLInputElement>('input[type="file"]')!;
    const archivo = new File(['{"hola": 1}'], 'malo.json', { type: 'application/json' });
    Object.defineProperty(input, 'files', { value: [archivo] });

    input.dispatchEvent(new Event('change'));
    await new Promise((r) => setTimeout(r));
    await fixture.whenStable();

    expect(raiz.querySelector('[role="status"].error')!.textContent).toContain(
      'formato de un respaldo',
    );
  });

  it('llena el formulario con lo que envía otra app y limpia la dirección', async () => {
    history.replaceState(null, '', '/?empresa=Acme&cargo=QA&modalidad=hibrido');
    await iniciar();

    expect(campo('Empresa').value).toBe('Acme');
    expect(campo('Modalidad').value).toBe('hibrido');
    expect(raiz.querySelector('[role=status]')!.textContent).toContain('Datos recibidos');
    expect(location.search).toBe('');
    expect(cargos('Postulado')).toEqual([]);

    await enviar();
    expect(cargos('Postulado')).toEqual(['QA']);
    // Abierta sola, sin el resto del ecosistema, no ofrece enlaces a otras apps.
    expect(raiz.querySelector('.tarjeta a')).toBeNull();
  });
});
