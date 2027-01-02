export interface Integrante {
  nombre: string;
  ausencia?: { desde: string; hasta: string; motivo: string };
}

export interface PlanPedido {
  equipo: string;
  inicio: string;
  fin: string;
  horaCambio: string;
  descansoDias: number;
  personas: Integrante[];
}

/** Siete guardias con todos los tipos de día: hábiles, sábado, domingo y el festivo de Reyes (lunes 11). */
export const SEMANA_DE_REYES: PlanPedido = {
  equipo: 'Mesa de ayuda',
  inicio: '2027-01-08',
  fin: '2027-01-14',
  horaCambio: '08:00',
  descansoDias: 1,
  personas: [
    { nombre: 'Ana' },
    { nombre: 'Luis Núñez' },
    { nombre: 'Marta', ausencia: { desde: '2027-01-08', hasta: '2027-01-09', motivo: 'grado' } },
  ],
};

export const unPlan = (cambios: Partial<PlanPedido> = {}): PlanPedido => ({ ...SEMANA_DE_REYES, ...cambios });

export function fechasDe({ inicio, fin }: Pick<PlanPedido, 'inicio' | 'fin'>): string[] {
  const fechas: string[] = [];
  for (let t = Date.parse(inicio); t <= Date.parse(fin); t += 86_400_000) {
    fechas.push(new Date(t).toISOString().slice(0, 10));
  }
  return fechas;
}
