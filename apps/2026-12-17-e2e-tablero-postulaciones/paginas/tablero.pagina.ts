import { expect, type Locator, type Page } from '@playwright/test';
import { NOMBRES_ETAPA, type Etapa, type Modalidad, type Postulacion } from '../datos/postulaciones';

export const CLAVE_ALMACENAMIENTO = 'tablero-postulaciones';

export interface DatosFormulario {
  empresa?: string;
  cargo?: string;
  modalidad?: 'Remoto' | 'Híbrido' | 'Presencial';
  salario?: string;
  enlace?: string;
  fecha?: string;
}

/**
 * Page Object del tablero. Los tests hablan en el idioma de la persona usuaria
 * ("agregar una postulación", "moverla a Entrevista") y los selectores viven solo aquí.
 * Se prefieren roles y etiquetas accesibles sobre clases CSS.
 */
export class TableroPagina {
  readonly formulario: Locator;
  readonly mensaje: Locator;
  readonly busqueda: Locator;
  readonly filtroModalidad: Locator;

  constructor(readonly page: Page) {
    this.formulario = page.locator('form');
    this.mensaje = page.getByRole('status');
    const herramientas = page.locator('.herramientas');
    this.busqueda = herramientas.getByRole('searchbox', { name: 'Empresa o cargo' });
    this.filtroModalidad = herramientas.getByRole('combobox', { name: 'Modalidad' });
  }

  async abrir(): Promise<void> {
    await this.page.goto('/');
    await expect(this.page.getByRole('heading', { level: 1, name: 'Tablero de postulaciones' })).toBeVisible();
  }

  /** Deja el tablero con exactamente estas postulaciones (como si el usuario ya las tuviera guardadas). */
  async sembrar(lista: Postulacion[]): Promise<void> {
    await this.page.goto('/');
    await this.page.evaluate(
      ([clave, datos]) => localStorage.setItem(clave, datos),
      [CLAVE_ALMACENAMIENTO, JSON.stringify(lista)] as const,
    );
    await this.abrir();
  }

  async guardadas(): Promise<Postulacion[]> {
    const crudo = await this.page.evaluate((clave) => localStorage.getItem(clave), CLAVE_ALMACENAMIENTO);
    return JSON.parse(crudo ?? '[]') as Postulacion[];
  }

  campo(nombre: string): Locator {
    return this.formulario.getByLabel(nombre, { exact: false });
  }

  async llenarFormulario(datos: DatosFormulario): Promise<void> {
    if (datos.empresa !== undefined) await this.campo('Empresa').fill(datos.empresa);
    if (datos.cargo !== undefined) await this.campo('Cargo').fill(datos.cargo);
    if (datos.modalidad) await this.campo('Modalidad').selectOption({ label: datos.modalidad });
    if (datos.salario !== undefined) await this.campo('Salario mensual').fill(datos.salario);
    if (datos.enlace !== undefined) await this.campo('Enlace de la vacante').fill(datos.enlace);
    if (datos.fecha !== undefined) await this.campo('Fecha de postulación').fill(datos.fecha);
  }

  async agregar(datos: DatosFormulario): Promise<void> {
    await this.llenarFormulario(datos);
    await this.formulario.getByRole('button', { name: 'Agregar' }).click();
  }

  columna(etapa: Etapa): Locator {
    return this.page.getByRole('region', { name: NOMBRES_ETAPA[etapa], exact: true });
  }

  tarjeta(cargo: string): Locator {
    return this.page.locator('article.tarjeta').filter({ has: this.page.getByRole('heading', { name: cargo, exact: true }) });
  }

  async contador(etapa: Etapa): Promise<number> {
    return Number(await this.columna(etapa).locator('.contador').textContent());
  }

  resumen(dato: 'total' | 'activas' | 'tasa' | 'ofertas' | 'seguimiento'): Locator {
    return this.page.getByTestId(dato);
  }

  /** Camino accesible: el selector "Mover a" de la tarjeta. */
  async moverConSelector(cargo: string, etapa: Etapa): Promise<void> {
    await this.tarjeta(cargo).getByRole('combobox', { name: `Mover ${cargo} a` }).selectOption(etapa);
  }

  /**
   * Arrastre real con el mouse. Angular CDK necesita varios eventos de movimiento
   * para reconocer el arrastre, por eso se hace paso a paso y no con un solo dragTo.
   */
  async arrastrar(cargo: string, etapa: Etapa): Promise<void> {
    const origen = await this.tarjeta(cargo).locator('h3').boundingBox();
    const destino = await this.columna(etapa).boundingBox();
    if (!origen || !destino) throw new Error('No se pudo ubicar la tarjeta o la columna en pantalla.');
    const mouse = this.page.mouse;
    await mouse.move(origen.x + origen.width / 2, origen.y + origen.height / 2);
    await mouse.down();
    await mouse.move(origen.x + origen.width / 2 + 10, origen.y + origen.height / 2 + 10, { steps: 5 });
    await mouse.move(destino.x + destino.width / 2, destino.y + 60, { steps: 20 });
    await mouse.up();
  }

  async eliminar(cargo: string): Promise<void> {
    await this.tarjeta(cargo).getByRole('button', { name: `Eliminar ${cargo}` }).click();
  }

  async buscar(texto: string): Promise<void> {
    await this.busqueda.fill(texto);
  }

  async filtrarModalidad(modalidad: Modalidad | 'todas'): Promise<void> {
    await this.filtroModalidad.selectOption(modalidad);
  }

  /** Sube un respaldo usando el input de archivo oculto, como lo haría el botón "Importar respaldo". */
  async importar(nombre: string, contenido: string): Promise<void> {
    await this.page.locator('input[type="file"]').setInputFiles({
      name: nombre,
      mimeType: 'application/json',
      buffer: Buffer.from(contenido, 'utf-8'),
    });
  }

  async exportar(): Promise<{ nombre: string; contenido: string }> {
    const descarga = this.page.waitForEvent('download');
    await this.page.getByRole('button', { name: 'Exportar respaldo' }).click();
    const archivo = await descarga;
    const flujo = await archivo.createReadStream();
    const partes: Buffer[] = [];
    for await (const parte of flujo) partes.push(parte as Buffer);
    return { nombre: archivo.suggestedFilename(), contenido: Buffer.concat(partes).toString('utf-8') };
  }
}
