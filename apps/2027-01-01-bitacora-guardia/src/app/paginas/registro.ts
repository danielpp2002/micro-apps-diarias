import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Atencion, nombreResultado } from '../dominio/atencion';
import { diaLegible, duracion, Fecha, fechaDe, horaDe } from '../dominio/tiempo';
import { Bitacora } from '../estado/bitacora';

@Component({ imports: [RouterLink], templateUrl: './registro.html' })
export class Registro {
  protected readonly bitacora = inject(Bitacora);
  protected readonly horaDe = horaDe;
  protected readonly duracion = duracion;
  protected readonly diaLegible = diaLegible;
  protected readonly nombreResultado = nombreResultado;

  protected readonly dias = computed(() => {
    const dias = new Map<Fecha, Atencion[]>();
    for (const a of this.bitacora.atenciones()) {
      const fecha = fechaDe(a.inicio);
      dias.set(fecha, [...(dias.get(fecha) ?? []), a]);
    }
    return [...dias].map(([fecha, atenciones]) => ({ fecha, atenciones }));
  });

  protected titulo(a: Atencion): string {
    return [a.servicio, a.motivo].filter(Boolean).join(': ') || 'Sin detalles';
  }

  protected borrar(a: Atencion): void {
    if (confirm(`¿Borrar la atención de las ${horaDe(a.inicio)}?`)) this.bitacora.borrar(a.id);
  }
}
