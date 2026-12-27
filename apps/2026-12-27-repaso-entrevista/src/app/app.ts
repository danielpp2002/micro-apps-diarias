import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Estudio } from './estado/estudio';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header>
      <p class="marca">Repaso para entrevistas</p>
      <nav aria-label="Principal">
        <a
          routerLink="/"
          routerLinkActive="activo"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >Hoy</a
        >
        <a routerLink="/repaso" routerLinkActive="activo" ariaCurrentWhenActive="page">Repasar</a>
        <a routerLink="/preguntas" routerLinkActive="activo" ariaCurrentWhenActive="page"
          >Preguntas</a
        >
      </nav>
    </header>
    @if (estudio.errorAlGuardar()) {
      <p class="aviso" role="alert">
        Este navegador no permite guardar tu avance; se perderá al cerrar la página.
      </p>
    }
    <main><router-outlet /></main>
  `,
})
export class App {
  protected readonly estudio = inject(Estudio);
}
