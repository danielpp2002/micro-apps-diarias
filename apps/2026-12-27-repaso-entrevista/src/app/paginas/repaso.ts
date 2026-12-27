import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { fechaEnTexto } from '../dominio/fechas';
import { proximoRepaso, resultado } from '../dominio/progreso';
import { nombreTema } from '../dominio/tarjeta';
import { Estudio } from '../estado/estudio';

@Component({
  selector: 'app-repaso',
  imports: [RouterLink],
  templateUrl: './repaso.html',
})
export class Repaso {
  protected readonly estudio = inject(Estudio);
  private readonly injector = inject(Injector);
  private readonly titulo = viewChild<ElementRef<HTMLElement>>('titulo');

  protected readonly nombreTema = nombreTema;
  protected readonly actual = computed(() => this.estudio.plan().cola.at(0));
  private readonly idActual = computed(() => this.actual()?.id);

  /** Se reinician solos al cambiar de pregunta. */
  protected readonly revelada = linkedSignal({ source: this.idActual, computation: () => false });
  protected readonly mencionados = linkedSignal<string | undefined, boolean[]>({
    source: this.idActual,
    computation: () => [],
  });
  protected readonly mensaje = signal('');

  protected revelar(): void {
    this.revelada.set(true);
    this.mensaje.set('');
  }

  protected marcar(indice: number, evento: Event): void {
    const marcado = (evento.target as HTMLInputElement).checked;
    this.mencionados.update((m) => {
      const copia = [...m];
      copia[indice] = marcado;
      return copia;
    });
  }

  protected guardar(): void {
    const tarjeta = this.actual();
    if (!tarjeta) return;
    const intento = this.estudio.registrar(tarjeta, this.mencionados());
    const cuenta = `Mencionaste ${intento.cubiertos} de ${tarjeta.puntos.length} puntos.`;

    if (resultado(intento) === 'fallida') {
      this.mensaje.set(`${cuenta} Volverá al final de este repaso.`);
    } else {
      const hoy = this.estudio.hoy();
      const fecha = proximoRepaso(
        tarjeta.id,
        this.estudio.historial()[tarjeta.id],
        this.estudio.entrevista(),
        hoy,
      )!;
      this.mensaje.set(`${cuenta} Vuelve ${fechaEnTexto(fecha, hoy)}.`);
    }

    // Si la única pendiente es la misma pregunta, el id no cambia y hay que reiniciar a mano.
    this.revelada.set(false);
    this.mencionados.set([]);
    afterNextRender(() => this.titulo()?.nativeElement.focus(), { injector: this.injector });
  }
}
