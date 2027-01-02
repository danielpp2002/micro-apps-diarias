import { expect, type Locator, type Page } from '@playwright/test';
import { descargar } from './descargas';

export interface Pago {
  guardias: number;
  disponibilidad: number;
  extras: number;
  total: number;
}

/** Pago de guardias (.NET): la usa quien hace la nómina. */
export class PagoPagina {
  readonly importadas: Locator;
  readonly error: Locator;
  readonly estado: Locator;
  private readonly resultado: Locator;

  constructor(readonly page: Page) {
    this.importadas = page.locator('#importadas');
    this.estado = page.locator('#estado');
    this.error = page.getByRole('alert');
    this.resultado = page.locator('#resultado');
  }

  async cargarCalendario(ics: string): Promise<void> {
    await this.page.goto('/apps/pago-guardias/');
    await this.page.getByLabel('Calendario .ics').setInputFiles(ics);
    await expect(this.estado).toHaveText(/^Se leyeron \d+ guardias de \d+ personas\.$/);
  }

  async cargarBitacoras(...archivos: string[]): Promise<void> {
    await this.page.getByLabel('Archivos de Bitácora de guardia').setInputFiles(archivos);
    await expect(this.importadas).not.toBeEmpty();
  }

  async ponerSalario(persona: string, salario: number): Promise<void> {
    await this.page.getByLabel(persona, { exact: true }).fill(String(salario));
  }

  async ponerPeriodo(desde: string, hasta: string): Promise<void> {
    await this.page.getByLabel('Desde (opcional)').fill(desde);
    await this.page.getByLabel('Hasta (opcional)').fill(hasta);
  }

  /** Calcula y devuelve la tabla de la pantalla, con los valores en pesos. */
  async calcular(): Promise<Record<string, Pago>> {
    await this.page.getByRole('button', { name: 'Calcular pago' }).click();
    await expect(this.resultado.getByRole('heading', { level: 2 })).toBeVisible();
    const filas = await this.resultado.getByRole('table').first().locator('tbody tr').all();
    const pagos: Record<string, Pago> = {};
    for (const fila of filas) {
      const [persona, guardias, disponibilidad, extras, total] = await fila.getByRole('cell').allInnerTexts();
      pagos[persona!] = {
        guardias: Number(guardias),
        disponibilidad: enPesos(disponibilidad!),
        extras: enPesos(extras!),
        total: enPesos(total!),
      };
    }
    return pagos;
  }

  async totalDelEquipo(): Promise<number> {
    return enPesos(await this.resultado.getByRole('heading', { level: 2 }).innerText());
  }

  /** Horas y valor de un concepto del detalle, como se leen en pantalla. */
  async concepto(nombre: string): Promise<{ horas: string; factor: string; valor: number }> {
    const fila = this.resultado.getByRole('row').filter({ has: this.page.getByRole('cell', { name: nombre, exact: true }) });
    await expect(fila, `una sola fila de "${nombre}"`).toHaveCount(1);
    const [, horas, , factor, valor] = await fila.getByRole('cell').allInnerTexts();
    return { horas: horas!, factor: factor!, valor: enPesos(valor!) };
  }

  exportarCsv(): Promise<string> {
    return descargar(this.page, () => this.page.getByRole('button', { name: 'Descargar CSV para nómina' }).click());
  }
}

const enPesos = (texto: string) => Number(texto.replace(/\D/g, ''));
