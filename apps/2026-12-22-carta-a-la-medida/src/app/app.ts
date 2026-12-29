import { Component, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { map } from 'rxjs';
import { AlmacenPerfil } from './carta/almacen.service';
import {
  ANIOS_MAXIMOS,
  asunto,
  comparar,
  enlaceCorreo,
  habilidadesDelPerfil,
  redactar,
  textoAnios,
  Tono,
  TONOS,
} from './carta/carta';
import { DESTINO_EJEMPLO, PERFIL_EJEMPLO, VACANTE_EJEMPLO } from './carta/ejemplo';
import { enlaceA, limpiarDireccion } from './ecosistema';
import { analizarVacante } from './carta/vacante';

@Component({
  selector: 'app-root',
  imports: [ReactiveFormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  private readonly almacen = inject(AlmacenPerfil);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly guardado = this.almacen.leer();

  protected readonly tonos = TONOS;
  protected readonly textoAnios = textoAnios;

  protected readonly formulario = this.fb.group({
    vacante: '',
    destino: this.fb.group({ empresa: '', cargo: '', contacto: '' }),
    perfil: this.fb.group({
      nombre: [this.guardado.nombre, Validators.required],
      titulo: this.guardado.titulo,
      correo: [this.guardado.correo, Validators.email],
      telefono: this.guardado.telefono,
      enlace: [this.guardado.enlace, Validators.pattern(/^https?:\/\/\S+$/)],
      anios: this.fb.control<number | null>(this.guardado.anios, [
        Validators.min(0),
        Validators.max(ANIOS_MAXIMOS),
      ]),
      habilidades: this.guardado.habilidades,
      logros: this.guardado.logros,
    }),
    tono: this.fb.control<Tono>('formal'),
    mencionarFaltantes: false,
  });

  private readonly valores = toSignal(
    this.formulario.valueChanges.pipe(map(() => this.formulario.getRawValue())),
    { initialValue: this.formulario.getRawValue() },
  );

  protected readonly perfil = computed(() => this.valores().perfil);
  protected readonly vacante = computed(() => analizarVacante(this.valores().vacante));
  protected readonly comparacion = computed(() => comparar(this.perfil(), this.vacante()));
  protected readonly habilidadesPropias = computed(() => habilidadesDelPerfil(this.perfil()));
  protected readonly generada = computed(() => {
    const { destino, tono, mencionarFaltantes } = this.valores();
    return redactar(this.perfil(), destino, this.comparacion(), { tono, mencionarFaltantes });
  });

  /** Lo que la persona cambió a mano; null mientras use el texto generado. */
  protected readonly edicion = signal<string | null>(null);
  protected readonly carta = computed(() => this.edicion() ?? this.generada());
  protected readonly palabras = computed(() => this.carta().split(/\s+/).filter(Boolean).length);
  protected readonly correoListo = computed(() =>
    enlaceCorreo(
      this.vacante().correo,
      asunto(this.perfil(), this.valores().destino),
      this.carta(),
    ),
  );
  protected readonly mensaje = signal('');

  /** Enlace para registrar esta postulación; null fuera del ecosistema o si faltan datos. */
  protected readonly enlaceTablero = computed(() => {
    const { empresa, cargo } = this.valores().destino;
    return empresa.trim() && cargo.trim()
      ? enlaceA('tablero', { empresa: empresa.trim(), cargo: cargo.trim() })
      : null;
  });

  constructor() {
    const recibido = new URLSearchParams(location.search);
    const empresa = recibido.get('empresa')?.trim() ?? '';
    const cargo = recibido.get('cargo')?.trim() ?? '';
    if (empresa || cargo) {
      this.formulario.controls.destino.patchValue({ empresa, cargo });
      this.mensaje.set('Empresa y cargo recibidos. Pega el texto de la vacante.');
      limpiarDireccion();
    }
    effect(() => {
      if (!this.almacen.guardar(this.perfil())) {
        this.mensaje.set(
          'Este navegador no permite guardar tu perfil; se perderá al cerrar la página.',
        );
      }
    });
  }

  protected cargarEjemplo(): void {
    // No pisa un perfil ya escrito: solo llena la vacante.
    const conPerfil = Object.values(this.perfil()).some((v) => v !== null && String(v).trim());
    this.formulario.patchValue({
      vacante: VACANTE_EJEMPLO,
      destino: DESTINO_EJEMPLO,
      ...(conPerfil ? {} : { perfil: PERFIL_EJEMPLO }),
    });
    this.edicion.set(null);
    this.mensaje.set('Ejemplo cargado.');
  }

  protected editar(evento: Event): void {
    this.edicion.set((evento.target as HTMLTextAreaElement).value);
  }

  protected restaurar(): void {
    this.edicion.set(null);
    this.mensaje.set('Volviste a la versión generada.');
  }

  protected async copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(this.carta());
      this.mensaje.set('Carta copiada.');
    } catch {
      this.mensaje.set('No se pudo copiar. Selecciona el texto y cópialo a mano.');
    }
  }

  protected invalido(campo: 'nombre' | 'correo' | 'enlace' | 'anios'): boolean {
    const control = this.formulario.controls.perfil.controls[campo];
    return control.invalid && control.touched;
  }
}
