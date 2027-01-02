import { expect, type Page } from '@playwright/test';
import type { PlanPedido } from '../datos/equipo';
import { descargar } from './descargas';

/** Página de la API de turnos (Java). */
export class TurnosPagina {
  constructor(readonly page: Page) {}

  async planificar(plan: PlanPedido): Promise<void> {
    await this.page.goto('/apps/turnos/');
    const campo = (nombre: string) => this.page.getByLabel(nombre);
    await campo('Equipo').fill(plan.equipo);
    await campo('Desde').fill(plan.inicio);
    await campo('Hasta').fill(plan.fin);
    await campo('Cambio de turno').fill(plan.horaCambio);
    await campo('Días de descanso').fill(String(plan.descansoDias));
    await campo('Personas').fill(
      plan.personas
        .map(({ nombre, ausencia: a }) => (a ? `${nombre}; ${a.desde} a ${a.hasta} ${a.motivo}` : nombre))
        .join('\n'),
    );
    await this.page.getByRole('button', { name: 'Planificar' }).click();
    await expect(this.page.getByRole('heading', { name: 'Reparto' })).toBeVisible();
  }

  exportar(): Promise<string> {
    return descargar(this.page, () => this.page.getByRole('button', { name: 'Descargar .ics' }).click());
  }
}
