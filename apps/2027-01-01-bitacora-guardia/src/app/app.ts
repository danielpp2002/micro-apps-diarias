import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Bitacora } from './estado/bitacora';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header>
      <p class="marca">Bitácora de guardia</p>
      <nav aria-label="Principal">
        <a
          routerLink="/"
          routerLinkActive="activo"
          ariaCurrentWhenActive="page"
          [routerLinkActiveOptions]="{ exact: true }"
          >Atender</a
        >
        <a routerLink="/registro" routerLinkActive="activo" ariaCurrentWhenActive="page"
          >Registro</a
        >
        <a routerLink="/entrega" routerLinkActive="activo" ariaCurrentWhenActive="page">Entregar</a>
      </nav>
    </header>
    @if (bitacora.errorAlGuardar()) {
      <p class="aviso" role="alert">
        Este navegador no permite guardar. Lo que anotes se perderá al cerrar la página.
      </p>
    }
    <main><router-outlet /></main>
  `,
})
export class App {
  protected readonly bitacora = inject(Bitacora);
}
