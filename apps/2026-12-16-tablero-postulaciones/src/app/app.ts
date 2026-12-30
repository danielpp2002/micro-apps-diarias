import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CurrencyPipe, registerLocaleData } from '@angular/common';
import localeEsCo from '@angular/common/locales/es-CO';
import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  diasEntre,
  ETAPAS,
  Etapa,
  filtrar,
  Modalidad,
  MODALIDADES,
  necesitaSeguimiento,
  Postulacion,
} from './postulaciones/modelo';
import { limpiarDireccion, postulacionRecibida, siguientePaso } from './ecosistema';
import { PostulacionesService } from './postulaciones/postulaciones.service';

registerLocaleData(localeEsCo);

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule, CdkDropListGroup, CdkDropList, CdkDrag, CurrencyPipe],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly servicio = inject(PostulacionesService);
  private readonly fb = inject(FormBuilder);

  protected readonly etapas = ETAPAS;
  protected readonly modalidades = MODALIDADES;
  protected readonly estadisticas = this.servicio.estadisticas;
  protected readonly hoy = this.servicio.fechaDeHoy();

  protected readonly textoFiltro = signal('');
  protected readonly modalidadFiltro = signal<Modalidad | 'todas'>('todas');
  protected readonly mensaje = signal<{ tipo: 'ok' | 'error'; texto: string } | null>(null);

  protected readonly formulario = this.fb.nonNullable.group({
    empresa: ['', [Validators.required, Validators.maxLength(80)]],
    cargo: ['', [Validators.required, Validators.maxLength(80)]],
    modalidad: ['remoto' as Modalidad, Validators.required],
    salario: this.fb.control<number | null>(null, Validators.min(0)),
    enlace: ['', Validators.pattern(/^https?:\/\/\S+$/)],
    fechaPostulacion: [this.hoy, Validators.required],
  });

  constructor() {
    const recibida = postulacionRecibida(location.search);
    if (recibida) {
      this.formulario.patchValue({ ...recibida, enlace: recibida.enlace ?? '' });
      this.mensaje.set({ tipo: 'ok', texto: 'Datos recibidos. Revísalos y pulsa Agregar.' });
      limpiarDireccion();
    }
  }

  protected readonly siguientePaso = (p: Postulacion) => siguientePaso(p);

  /** Postulaciones filtradas y agrupadas por etapa para pintar las columnas. */
  protected readonly columnas = computed(() => {
    const visibles = filtrar(this.servicio.postulaciones(), {
      texto: this.textoFiltro(),
      modalidad: this.modalidadFiltro(),
    });
    return this.etapas.map((etapa) => ({
      ...etapa,
      tarjetas: visibles.filter((p) => p.etapa === etapa.id),
    }));
  });

  protected agregar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    this.servicio.agregar({ ...valores, enlace: valores.enlace || null });
    this.formulario.reset({ modalidad: valores.modalidad, fechaPostulacion: this.hoy });
    this.mensaje.set({ tipo: 'ok', texto: `Agregada: ${valores.cargo} en ${valores.empresa}.` });
  }

  protected soltar(evento: CdkDragDrop<Etapa, Etapa, Postulacion>): void {
    if (evento.previousContainer !== evento.container) {
      this.servicio.mover(evento.item.data.id, evento.container.data);
    }
  }

  protected mover(id: string, etapa: string): void {
    this.servicio.mover(id, etapa as Etapa);
  }

  protected eliminar(p: Postulacion): void {
    this.servicio.eliminar(p.id);
    this.mensaje.set({ tipo: 'ok', texto: `Eliminada: ${p.cargo} en ${p.empresa}.` });
  }

  protected necesitaSeguimiento(p: Postulacion): boolean {
    return necesitaSeguimiento(p, this.hoy);
  }

  protected nombreModalidad(id: Modalidad): string {
    return this.modalidades.find((m) => m.id === id)?.nombre ?? id;
  }

  protected diasSinCambios(p: Postulacion): number {
    return diasEntre(p.actualizada, this.hoy);
  }

  protected invalido(campo: keyof typeof this.formulario.controls): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && control.touched;
  }

  protected exportar(): void {
    const blob = new Blob([this.servicio.exportar()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `postulaciones-${this.hoy}.json`;
    enlace.click();
    URL.revokeObjectURL(url);
  }

  protected async importar(evento: Event): Promise<void> {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) return;
    try {
      const cantidad = this.servicio.importar(await archivo.text());
      this.mensaje.set({ tipo: 'ok', texto: `Se importaron ${cantidad} postulaciones.` });
    } catch (error) {
      this.mensaje.set({ tipo: 'error', texto: (error as Error).message });
    } finally {
      input.value = '';
    }
  }
}
