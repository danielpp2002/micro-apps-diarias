import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import { devices } from '@playwright/test';
import { descargar } from './descargas';

export interface AtencionEscrita {
  inicio: string;
  fin: string;
  servicio?: string;
  motivo?: string;
  nota?: string;
}

/** Bitácora de guardia (Angular): cada persona la lleva en su propio celular. */
export class BitacoraPagina {
  readonly cronometro: Locator;
  readonly nota: Locator;

  private constructor(readonly page: Page) {
    this.cronometro = page.getByRole('timer');
    this.nota = page.getByLabel('Nota de entrega en Markdown');
  }

  /** Un celular aparte, con sus propios datos y con el reloj detenido a esa hora de Colombia. */
  static async enCelular(browser: Browser, hora: string, zona = 'America/Bogota'): Promise<BitacoraPagina> {
    const contexto = await browser.newContext({ ...devices['Pixel 7'], locale: 'es-CO', timezoneId: zona });
    const page = await contexto.newPage();
    await page.clock.install({ time: enColombia(hora) });
    await page.goto('/apps/bitacora/');
    return new BitacoraPagina(page);
  }

  async sonLas(hora: string): Promise<void> {
    await this.page.clock.setSystemTime(enColombia(hora));
  }

  async empezar(): Promise<void> {
    await this.page.getByRole('button', { name: 'Empezar atención' }).click();
    await expect(this.cronometro).toBeVisible();
  }

  async terminar(datos: { servicio: string; motivo: string; resultado: string }): Promise<void> {
    await this.page.getByLabel('Servicio').fill(datos.servicio);
    await this.page.getByLabel('Motivo').fill(datos.motivo);
    await this.page.getByLabel(datos.resultado).check();
    await this.page.getByRole('button', { name: 'Terminar atención' }).click();
    await expect(this.cronometro).toBeHidden();
  }

  async agregarAMano(a: AtencionEscrita): Promise<void> {
    await this.ir('Registro');
    await this.page.getByRole('link', { name: 'Agregar a mano' }).click();
    await this.page.getByLabel('Empezó').fill(a.inicio);
    await this.page.getByLabel('Terminó').fill(a.fin);
    await this.page.getByLabel('Servicio').fill(a.servicio ?? 'Pagos');
    await this.page.getByLabel('Motivo').fill(a.motivo ?? 'No responde');
    await this.page.getByLabel('Qué hiciste').fill(a.nota ?? '');
    await this.page.getByLabel('Quedó resuelta').check();
    await this.page.getByRole('button', { name: 'Guardar atención' }).click();
    await expect(this.page.getByRole('heading', { name: 'Registro' })).toBeVisible();
  }

  async corregirFin(atencion: string, fin: string): Promise<void> {
    await this.ir('Registro');
    await this.page.getByRole('link', { name: `Corregir: ${atencion}` }).click();
    await this.page.getByLabel('Terminó').fill(fin);
    await this.page.getByRole('button', { name: 'Guardar atención' }).click();
    await expect(this.page.getByRole('heading', { name: 'Registro' })).toBeVisible();
  }

  /** Abre la entrega con el nombre de quien estuvo de guardia. Sin periodo, la app usa la última semana. */
  async entregar(persona: string, periodo?: { desde: string; hasta: string }): Promise<void> {
    await this.ir('Entregar');
    if (periodo) {
      await this.page.getByLabel('Desde').fill(periodo.desde);
      await this.page.getByLabel('Hasta').fill(periodo.hasta);
    }
    const nombre = this.page.getByLabel('Tu nombre, como aparece');
    await nombre.fill(persona);
    await nombre.blur();
  }

  archivoParaNomina(): Promise<string> {
    return descargar(this.page, () => this.page.getByRole('button', { name: 'Descargar archivo' }).click());
  }

  async cerrar(): Promise<void> {
    await this.page.context().close();
  }

  private async ir(pagina: 'Registro' | 'Entregar'): Promise<void> {
    await this.page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: pagina }).click();
  }
}

/** Colombia no cambia de hora: siempre es UTC-5. */
const enColombia = (hora: string) => new Date(`${hora}:00-05:00`);
