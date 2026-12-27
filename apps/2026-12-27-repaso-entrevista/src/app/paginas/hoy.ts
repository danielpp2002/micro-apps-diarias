import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { diasEntre, fechaEnTexto } from '../dominio/fechas';
import { NUEVAS_POR_DIA } from '../dominio/plan';
import { nombreTema, TEMAS } from '../dominio/tarjeta';
import { Estudio } from '../estado/estudio';

@Component({
  selector: 'app-hoy',
  imports: [RouterLink],
  templateUrl: './hoy.html',
})
export class Hoy {
  protected readonly estudio = inject(Estudio);
  protected readonly temas = TEMAS;
  protected readonly nombreTema = nombreTema;
  protected readonly plan = this.estudio.plan;

  protected readonly cuentaRegresiva = computed(() => {
    const entrevista = this.estudio.entrevista();
    if (!entrevista) {
      return `Sin fecha de entrevista: verás hasta ${NUEVAS_POR_DIA} preguntas nuevas por día.`;
    }
    const dias = diasEntre(this.estudio.hoy(), entrevista);
    if (dias < 0) return 'Esa entrevista ya pasó. Cambia la fecha cuando tengas otra.';
    if (dias === 0)
      return 'Tu entrevista es hoy. No hay preguntas nuevas: lee lo que se te escapa.';
    if (dias === 1) return 'Tu entrevista es mañana.';
    return `Faltan ${dias} días para tu entrevista.`;
  });

  protected readonly siguiente = computed(() => {
    const s = this.plan().siguiente;
    if (!s) return '';
    const cantidad = s.cantidad === 1 ? '1 pregunta' : `${s.cantidad} preguntas`;
    return `El próximo repaso es ${fechaEnTexto(s.fecha, this.estudio.hoy())}, con ${cantidad}.`;
  });

  protected cambiarFecha(evento: Event): void {
    this.estudio.fijarEntrevista((evento.target as HTMLInputElement).value);
  }
}
