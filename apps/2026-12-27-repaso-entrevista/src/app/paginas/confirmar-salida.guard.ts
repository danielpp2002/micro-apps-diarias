import { CanDeactivateFn } from '@angular/router';

export interface ConCambios {
  hayCambios(): boolean;
}

export const confirmarSalida: CanDeactivateFn<ConCambios> = (pagina) =>
  !pagina.hayCambios() || confirm('Tienes cambios sin guardar. ¿Quieres salir y perderlos?');
