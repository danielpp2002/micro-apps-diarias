import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from './app';
import { appConfig } from './app.config';
import { deLocal, HORA, MINUTO } from './dominio/tiempo';
import { Bitacora, RELOJ } from './estado/bitacora';

describe('App', () => {
  let fixture: ComponentFixture<App>;
  let raiz: HTMLElement;
  let ahora: number;

  beforeEach(() => {
    localStorage.clear();
    ahora = deLocal('2027-01-01T02:10')!;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    fixture.destroy();
  });

  async function abrir(ruta = '/'): Promise<void> {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [App],
      providers: [...appConfig.providers, { provide: RELOJ, useValue: () => ahora }],
    });
    fixture = TestBed.createComponent(App);
    raiz = fixture.nativeElement;
    await ir(ruta);
  }

  async function ir(ruta: string): Promise<void> {
    await TestBed.inject(Router).navigateByUrl(ruta);
    await fixture.whenStable();
  }

  async function avanzar(ms: number): Promise<void> {
    ahora += ms;
    TestBed.inject(Bitacora).actualizarHora();
    await fixture.whenStable();
  }

  function boton(nombre: string): HTMLButtonElement {
    const b = [...raiz.querySelectorAll<HTMLButtonElement>('button, a')].find(
      (x) => (x.getAttribute('aria-label') ?? x.textContent!.trim()) === nombre,
    );
    if (!b) throw new Error(`No existe el botón o enlace "${nombre}"`);
    return b;
  }

  async function pulsar(nombre: string): Promise<void> {
    boton(nombre).click();
    await fixture.whenStable();
  }

  async function escribir(etiqueta: string, valor: string): Promise<void> {
    const elemento = campo(etiqueta);
    elemento.value = valor;
    elemento.dispatchEvent(new Event('input'));
    elemento.dispatchEvent(new Event('change'));
    await fixture.whenStable();
  }

  function campo(etiqueta: string): HTMLInputElement {
    const label = [...raiz.querySelectorAll('label')].find((l) =>
      l.textContent!.trim().startsWith(etiqueta),
    );
    if (!label) throw new Error(`No existe el campo "${etiqueta}"`);
    return label.querySelector('input, textarea')!;
  }

  const texto = (selector: string) => raiz.querySelector(selector)?.textContent!.trim();
  const cifra = (id: string) => texto(`[data-testid=${id}]`);

  async function atender(minutos: number, datos: Record<string, string> = {}): Promise<void> {
    await pulsar('Empezar atención');
    for (const [etiqueta, valor] of Object.entries(datos)) await escribir(etiqueta, valor);
    await avanzar(minutos * MINUTO);
    await pulsar('Terminar atención');
  }

  it('cuenta el tiempo, guarda y pide completar lo que faltó', async () => {
    await abrir();
    await pulsar('Empezar atención');
    await avanzar(65_000);
    expect(texto('.cronometro')).toBe('00:01:05');

    await pulsar('Terminar atención');
    expect(texto('.estado')).toBe('Atención guardada.');
    await pulsar('Completar: vie 1 ene 2027, 02:10');
    await vi.waitFor(() => expect(texto('h1')).toBe('Corregir atención'));
    expect(campo('Empezó').value).toBe('2027-01-01T02:10');

    await escribir('Servicio', 'Pagos');
    await escribir('Motivo', 'Cola detenida');
    campo('Queda pendiente').click();
    await pulsar('Guardar atención');
    await vi.waitFor(() => expect(texto('h1')).toBe('Registro'));
    expect(texto('.lista strong')).toBe('Pagos: Cola detenida');
    expect(texto('.lista .nota')).toContain('Queda pendiente');

    await ir('/');
    expect(raiz.textContent).not.toContain('Te falta completar');
  });

  it('avisa si parece olvidada y permite poner la hora real', async () => {
    await abrir();
    await pulsar('Empezar atención');
    await avanzar(30 * HORA);
    expect(texto('.alerta')).toContain('más de 4 horas');

    await pulsar('Terminar atención');
    expect(texto('[role=alert]')).toContain('más de 24 horas');
    await escribir('Terminó a las', '');
    await pulsar('Terminar atención');
    expect(texto('[role=alert]')).toContain('Escribe la fecha');
    await escribir('Terminó a las', '2027-01-01T02:40');
    await pulsar('Terminar atención');
    expect(texto('.estado')).toBe('Atención guardada.');

    await ir('/registro');
    expect(texto('.lista .nota')).toContain('02:10 a 02:40 · 30 min');
  });

  it('solo descarta si se confirma', async () => {
    const confirmar = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.stubGlobal('confirm', confirmar);
    await abrir();
    await pulsar('Empezar atención');
    await pulsar('Descartar');
    expect(texto('h1')).toBe('Atención en curso');
    await pulsar('Descartar');
    expect(texto('h1')).toBe('¿Te llamaron?');
  });

  it('agrega a mano, rechaza un cruce y borra', async () => {
    vi.stubGlobal('confirm', () => true);
    await abrir();
    await atender(20);
    await ir('/registro/nueva');
    await pulsar('Guardar atención');
    expect(texto('[role=alert]')).toContain('Escribe la fecha');

    await escribir('Empezó', '2027-01-01T02:00');
    await escribir('Terminó', '2027-01-01T02:15');
    await pulsar('Guardar atención');
    expect(texto('[role=alert]')).toBe('Se cruza con otra atención.');

    await escribir('Terminó', '2027-01-01T02:10');
    await pulsar('Guardar atención');
    await vi.waitFor(() => expect(raiz.querySelectorAll('.lista li')).toHaveLength(2));
    await pulsar('Borrar: Sin detalles, 02:00');
    expect(raiz.querySelectorAll('.lista li')).toHaveLength(1);
  });

  it('una atención que ya no existe no abre un formulario vacío', async () => {
    await abrir('/registro/nada');
    expect(texto('h1')).toBe('Esa atención ya no está');
    expect(raiz.querySelector('form')).toBeNull();
  });

  it('resume el periodo y lo valida', async () => {
    await abrir();
    await atender(50, { Servicio: 'Pagos' });
    await avanzar(12 * HORA);
    await atender(10, { Servicio: 'Correo' });
    await ir('/entrega');
    expect([cifra('atenciones'), cifra('tiempo'), cifra('noches')]).toEqual(['2', '1 h', '1']);
    expect([...raiz.querySelectorAll('tbody th')].map((x) => x.textContent)).toEqual([
      'Pagos',
      'Correo',
    ]);

    await escribir('Hasta', '2026-12-31');
    expect(raiz.textContent).toContain('No hay atenciones en esas fechas.');
    await escribir('Hasta', '2026-12-01');
    expect(texto('[role=alert]')).toContain('no puede ser anterior');
  });

  it('copia la nota y, si no hay portapapeles, la deja seleccionada', async () => {
    await abrir();
    await atender(20, { Motivo: 'Cola detenida' });
    await ir('/entrega');
    const writeText = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error());
    vi.stubGlobal('navigator', { clipboard: { writeText } });

    await pulsar('Copiar nota');
    expect(writeText.mock.calls[0][0]).toContain('Cola detenida');
    await vi.waitFor(() => expect(texto('.estado')).toBe('Nota copiada.'));

    await pulsar('Copiar nota');
    await vi.waitFor(() => expect(texto('.estado')).toContain('quedó seleccionada'));
    const area = raiz.querySelector<HTMLTextAreaElement>('.entrega')!;
    expect(area.selectionEnd).toBe(area.value.length);
  });

  it('descarga el archivo de nómina cuando hay nombre', async () => {
    await abrir();
    await atender(60);
    await ir('/entrega');
    expect(boton('Descargar archivo').disabled).toBe(true);
    await escribir('Tu nombre', ' Ana  Ruiz ');

    let blob!: Blob;
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
      blob = b as Blob;
      return 'blob:x';
    });
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    await pulsar('Descargar archivo');
    expect((clic.mock.contexts[0] as HTMLAnchorElement).download).toBe(
      'atenciones-ana-ruiz-2026-12-26-a-2027-01-01.json',
    );
    expect(JSON.parse(await blob.text())).toEqual({
      atenciones: [{ persona: 'Ana Ruiz', inicio: '2027-01-01T02:10', fin: '2027-01-01T03:10' }],
    });
  });
});
