import { Component, computed, DOCUMENT, inject, signal } from '@angular/core';
import { nombreArchivo, paraNomina } from '../dominio/nomina';
import { enPeriodo, notaDeEntrega, Periodo, plural, resumir } from '../dominio/resumen';
import { DIA, duracion, fechaDe, inicioDelDia } from '../dominio/tiempo';
import { enlaceA } from '../ecosistema';
import { Bitacora } from '../estado/bitacora';

@Component({ templateUrl: './entrega.html' })
export class Entrega {
  protected readonly bitacora = inject(Bitacora);
  private readonly documento = inject(DOCUMENT);

  protected readonly duracion = duracion;
  protected readonly plural = plural;
  protected readonly pago = enlaceA('pago-guardias');
  protected readonly mensaje = signal('');

  protected readonly periodo = signal<Periodo>(this.ultimaSemana());
  protected readonly errorPeriodo = computed(() => {
    const { desde, hasta } = this.periodo();
    if (inicioDelDia(desde) === null || inicioDelDia(hasta) === null)
      return 'Elige las dos fechas.';
    return desde > hasta ? 'La fecha final no puede ser anterior a la inicial.' : null;
  });
  protected readonly atenciones = computed(() =>
    this.errorPeriodo() ? [] : enPeriodo(this.bitacora.atenciones(), this.periodo()),
  );
  protected readonly resumen = computed(() => resumir(this.atenciones()));
  protected readonly nota = computed(() =>
    notaDeEntrega(this.bitacora.nombre(), this.periodo(), this.atenciones()),
  );

  protected cambiarPeriodo(parte: Partial<Periodo>): void {
    this.mensaje.set('');
    this.periodo.update((p) => ({ ...p, ...parte }));
  }

  protected async copiar(area: HTMLTextAreaElement): Promise<void> {
    try {
      await this.documento.defaultView!.navigator.clipboard.writeText(this.nota());
      this.mensaje.set('Nota copiada.');
    } catch {
      // Sin permiso o sin HTTPS no hay portapapeles: queda seleccionada para copiarla a mano.
      area.select();
      this.mensaje.set('No se pudo copiar. La nota quedó seleccionada para que la copies.');
    }
  }

  protected descargar(): void {
    const nombre = this.bitacora.nombre();
    const contenido = JSON.stringify(paraNomina(nombre, this.atenciones()), null, 2);
    const enlace = this.documento.createElement('a');
    enlace.href = URL.createObjectURL(new Blob([contenido], { type: 'application/json' }));
    enlace.download = nombreArchivo(nombre, this.periodo());
    enlace.click();
    URL.revokeObjectURL(enlace.href);
    this.mensaje.set('Archivo descargado.');
  }

  private ultimaSemana(): Periodo {
    const ahora = this.bitacora.actualizarHora();
    return { desde: fechaDe(ahora - 6 * DIA), hasta: fechaDe(ahora) };
  }
}
