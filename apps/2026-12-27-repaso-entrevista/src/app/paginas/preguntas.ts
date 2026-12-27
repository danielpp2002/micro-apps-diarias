import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { fechaEnTexto } from '../dominio/fechas';
import { nivel, NIVEL_MAXIMO, proximoRepaso } from '../dominio/progreso';
import { nombreTema, Tarjeta, TEMAS } from '../dominio/tarjeta';
import { Estudio } from '../estado/estudio';

@Component({
  selector: 'app-preguntas',
  imports: [RouterLink],
  templateUrl: './preguntas.html',
})
export class Preguntas {
  protected readonly estudio = inject(Estudio);
  protected readonly temas = TEMAS;
  protected readonly nombreTema = nombreTema;

  protected readonly tema = signal('');
  protected readonly busqueda = signal('');

  protected readonly filas = computed(() => {
    const texto = normalizar(this.busqueda());
    return this.estudio
      .tarjetas()
      .filter((t) => !this.tema() || t.tema === this.tema())
      .filter((t) => normalizar([t.pregunta, ...t.puntos].join(' ')).includes(texto))
      .map((tarjeta) => ({
        tarjeta,
        propia: this.estudio.esPropia(tarjeta.id),
        estado: this.estado(tarjeta),
      }));
  });

  protected valor(evento: Event): string {
    return (evento.target as HTMLInputElement | HTMLSelectElement).value;
  }

  protected borrar(tarjeta: Tarjeta): void {
    if (confirm(`¿Borrar "${tarjeta.pregunta}" y su historial?`)) {
      this.estudio.borrarPropia(tarjeta.id);
    }
  }

  private estado(tarjeta: Tarjeta): string {
    const intentos = this.estudio.historial()[tarjeta.id] ?? [];
    const hoy = this.estudio.hoy();
    const fecha = proximoRepaso(tarjeta.id, intentos, this.estudio.entrevista(), hoy);
    if (!fecha) return 'Sin ver';
    const cuando = fecha <= hoy ? 'toca hoy' : `vuelve ${fechaEnTexto(fecha, hoy)}`;
    return `Nivel ${nivel(intentos)} de ${NIVEL_MAXIMO}, ${cuando}`;
  }
}

/** Sin mayúsculas ni tildes, para que "sesion" encuentre "sesión". */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
