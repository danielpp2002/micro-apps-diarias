import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Resultado, RESULTADOS } from '../dominio/atencion';
import { aLocal, cronometro, deLocal, diaLegible, fechaDe, HORA, horaDe } from '../dominio/tiempo';
import { Bitacora } from '../estado/bitacora';

const SOSPECHOSA = 4 * HORA;

@Component({ imports: [RouterLink], templateUrl: './atender.html' })
export class Atender {
  protected readonly bitacora = inject(Bitacora);
  protected readonly resultados = RESULTADOS;
  protected readonly error = signal<string | null>(null);
  protected readonly mensaje = signal('');
  protected readonly otraHora = signal(false);
  protected readonly finEscrito = signal('');

  private readonly transcurrido = computed(
    () => this.bitacora.ahora() - (this.bitacora.enCurso()?.inicio ?? 0),
  );
  protected readonly tiempo = computed(() => cronometro(this.transcurrido()));
  protected readonly olvidada = computed(() => this.transcurrido() > SOSPECHOSA);

  constructor() {
    this.bitacora.actualizarHora();
    const cadaSegundo = setInterval(() => this.bitacora.actualizarHora(), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(cadaSegundo));
  }

  protected cuando(instante: number): string {
    return `${diaLegible(fechaDe(instante))}, ${horaDe(instante)}`;
  }

  protected empezar(): void {
    this.mensaje.set('');
    this.bitacora.empezar();
  }

  protected elegir(resultado: Resultado): void {
    this.bitacora.anotar({ resultado });
  }

  protected mostrarOtraHora(): void {
    this.finEscrito.set(aLocal(this.bitacora.actualizarHora()));
    this.otraHora.set(true);
  }

  protected terminar(): void {
    const fin = this.otraHora() ? deLocal(this.finEscrito()) : undefined;
    const error =
      fin === null ? 'Escribe la fecha y la hora en que terminó.' : this.bitacora.terminar(fin);
    this.error.set(error);
    if (error) {
      if (!this.otraHora()) this.mostrarOtraHora();
      return;
    }
    this.otraHora.set(false);
    this.mensaje.set('Atención guardada.');
  }

  protected descartar(): void {
    if (!confirm('¿Descartar esta atención? No quedará en el registro.')) return;
    this.bitacora.descartar();
    this.otraHora.set(false);
    this.error.set(null);
    this.mensaje.set('Atención descartada.');
  }
}
