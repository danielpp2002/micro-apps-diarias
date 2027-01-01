import { Component, inject, input, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Resultado, RESULTADOS } from '../dominio/atencion';
import { aLocal, deLocal } from '../dominio/tiempo';
import { Bitacora } from '../estado/bitacora';

@Component({ imports: [ReactiveFormsModule, RouterLink], templateUrl: './editor.html' })
export class Editor implements OnInit {
  /** Llega de la ruta; no está al agregar una nueva. */
  readonly id = input<string>();

  protected readonly bitacora = inject(Bitacora);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);

  protected readonly resultados = RESULTADOS;
  protected readonly error = signal<string | null>(null);
  protected readonly existe = signal(true);
  protected readonly formulario = this.fb.nonNullable.group({
    inicio: '',
    fin: '',
    servicio: '',
    motivo: '',
    nota: '',
    resultado: this.fb.control<Resultado | null>(null),
  });

  ngOnInit(): void {
    const id = this.id();
    if (!id) return;
    const atencion = this.bitacora.buscar(id);
    if (!atencion) {
      this.existe.set(false);
      return;
    }
    this.formulario.patchValue({
      ...atencion,
      inicio: aLocal(atencion.inicio),
      fin: aLocal(atencion.fin),
    });
  }

  protected guardar(): void {
    const valores = this.formulario.getRawValue();
    const inicio = deLocal(valores.inicio);
    const fin = deLocal(valores.fin);
    this.error.set(
      inicio === null || fin === null
        ? 'Escribe la fecha y la hora de inicio y de fin.'
        : this.bitacora.guardar({ ...valores, inicio, fin }, this.id()),
    );
    if (!this.error()) void this.router.navigateByUrl('/registro');
  }
}
