import { Component, computed, inject, input, OnInit, signal } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormControl,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { TemaId, TEMAS } from '../dominio/tarjeta';
import { Estudio } from '../estado/estudio';
import { ConCambios } from './confirmar-salida.guard';

export const MAXIMO_PUNTOS = 8;

@Component({
  selector: 'app-editor',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './editor.html',
})
export class Editor implements OnInit, ConCambios {
  /** Llega de la ruta; vacío cuando la pregunta es nueva. */
  readonly id = input<string>();

  private readonly estudio = inject(Estudio);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly temas = TEMAS;
  protected readonly maximo = MAXIMO_PUNTOS;
  protected readonly enviado = signal(false);
  protected readonly noExiste = computed(() => {
    const id = this.id();
    return id !== undefined && !this.estudio.esPropia(id);
  });

  protected readonly formulario = this.fb.group({
    pregunta: ['', noVacio],
    tema: this.fb.control<TemaId>('java'),
    puntos: this.fb.array([this.punto(), this.punto()], sinRepetidos),
  });
  protected readonly puntos = this.formulario.controls.puntos;

  ngOnInit(): void {
    const tarjeta = this.estudio.tarjetas().find((t) => t.id === this.id());
    if (!tarjeta) return;
    this.puntos.clear();
    tarjeta.puntos.forEach((p) => this.puntos.push(this.punto(p)));
    this.formulario.patchValue({ pregunta: tarjeta.pregunta, tema: tarjeta.tema });
  }

  hayCambios(): boolean {
    return this.formulario.dirty;
  }

  protected agregar(): void {
    this.puntos.push(this.punto());
    this.formulario.markAsDirty();
  }

  protected quitar(indice: number): void {
    this.puntos.removeAt(indice);
    this.formulario.markAsDirty();
  }

  protected async guardar(): Promise<void> {
    this.enviado.set(true);
    if (this.formulario.invalid) return;
    const { pregunta, tema, puntos } = this.formulario.getRawValue();
    this.estudio.guardarPropia(
      { pregunta: pregunta.trim(), tema, puntos: puntos.map((p) => p.trim()) },
      this.id(),
    );
    this.formulario.markAsPristine();
    await this.router.navigateByUrl('/preguntas');
  }

  private punto(texto = ''): FormControl<string> {
    return this.fb.control(texto, noVacio);
  }
}

/** Validators.required acepta espacios en blanco; este no. */
function noVacio(control: AbstractControl<string>): ValidationErrors | null {
  return Validators.required(control) ?? (control.value.trim() ? null : { required: true });
}

function sinRepetidos(control: AbstractControl): ValidationErrors | null {
  const textos = (control.value as string[]).map((t) => t.trim().toLowerCase()).filter(Boolean);
  return new Set(textos).size < textos.length ? { repetidos: true } : null;
}
