import { expect, type Locator, type Page } from '@playwright/test';
import type { Calendario } from '../datos/cuentas';
import { fechasDe, type PlanPedido } from '../datos/equipo';
import { descargar } from './descargas';

/** Cambio de guardia (React): la usa quien coordina el equipo. */
export class CambioPagina {
  readonly aviso: Locator;
  readonly mensaje: Locator;
  private readonly dias: Locator;
  private readonly panel: Locator;
  private readonly formulario: Locator;

  constructor(readonly page: Page) {
    this.aviso = page.getByRole('status');
    this.mensaje = page.getByLabel('Mensaje para el equipo');
    this.dias = page.getByRole('region', { name: 'Guardias' }).getByRole('listitem');
    this.panel = page.getByRole('region', { name: /no puede el/ });
    this.formulario = page.getByRole('form', { name: 'Hacer otro plan' });
  }

  async abrir(): Promise<void> {
    await this.page.goto('/apps/guardias/');
  }

  /** Llena el formulario y espera el plan que calcula la API de turnos. */
  async planificar(plan: PlanPedido): Promise<void> {
    await this.page.getByText('Hacer otro plan').click();
    const campo = (nombre: string) => this.formulario.getByLabel(nombre, { exact: true });
    await campo('Equipo').fill(plan.equipo);
    await campo('Desde').fill(plan.inicio);
    await campo('Hasta').first().fill(plan.fin);
    await campo('Cambio de turno').fill(plan.horaCambio);
    // El texto de las opciones hace parte de la etiqueta: aquí no sirve el nombre exacto.
    await this.formulario.getByLabel('Días de descanso').selectOption(String(plan.descansoDias));

    // El formulario abre con el equipo del ejemplo: se deja una sola persona, sin ausencias.
    const grupos = this.formulario.getByRole('group', { name: /^Persona \d+$/ });
    while ((await grupos.count()) > 1) await grupos.last().getByRole('button', { name: /^Quitar a / }).click();
    const quitarAusencia = grupos.getByRole('button', { name: 'Quitar ausencia' });
    while ((await quitarAusencia.count()) > 0) await quitarAusencia.first().click();

    for (const [i, persona] of plan.personas.entries()) {
      if (i > 0) await this.formulario.getByRole('button', { name: 'Agregar persona' }).click();
      const grupo = grupos.nth(i);
      await grupo.getByLabel('Nombre').fill(persona.nombre);
      if (persona.ausencia) {
        await grupo.getByRole('button', { name: 'Agregar ausencia' }).click();
        await grupo.getByLabel('No está desde').fill(persona.ausencia.desde);
        await grupo.getByLabel('Hasta').fill(persona.ausencia.hasta);
        await grupo.getByLabel('Motivo').fill(persona.ausencia.motivo);
      }
    }
    await this.enviarPlan();
  }

  async enviarPlan(): Promise<void> {
    await this.formulario.getByRole('button', { name: 'Planificar' }).click();
    await expect(this.aviso).toHaveText('Plan listo. Todos los días quedaron cubiertos.');
  }

  /** Lo que se ve en el calendario. */
  async calendario(plan: Pick<PlanPedido, 'inicio' | 'fin'>): Promise<Calendario> {
    const fechas = fechasDe(plan);
    await expect(this.dias).toHaveCount(fechas.length);
    const personas = await this.dias.locator('strong').allTextContents();
    return Object.fromEntries(fechas.map((fecha, i) => [fecha, personas[i]!]));
  }

  /** Elige el primer intercambio que ofrece la app para ese día, el que más equilibra al equipo. */
  async intercambiar(dia: string): Promise<void> {
    await this.dias.getByRole('button', { name: dia }).click();
    await this.panel.getByRole('button', { name: /, por su / }).first().click();
    await expect(this.aviso).toHaveText(/^Listo: /);
  }

  async deshacer(): Promise<void> {
    await this.page.getByRole('button', { name: 'Deshacer el último' }).click();
    await expect(this.aviso).toHaveText(/^Se deshizo: /);
  }

  async saldos(): Promise<Record<string, string>> {
    const filas = await this.page.getByRole('region', { name: 'Tabla de saldos' }).locator('tbody tr').all();
    const pares = filas.map(async (f) => [
      await f.getByRole('rowheader').innerText(),
      await f.getByRole('cell').nth(3).innerText(),
    ]);
    return Object.fromEntries(await Promise.all(pares));
  }

  async prepararSiguiente(): Promise<void> {
    await this.page.getByRole('button', { name: 'Preparar el plan siguiente' }).click();
  }

  exportar(): Promise<string> {
    return descargar(this.page, () => this.page.getByRole('button', { name: 'Descargar .ics' }).click());
  }
}
