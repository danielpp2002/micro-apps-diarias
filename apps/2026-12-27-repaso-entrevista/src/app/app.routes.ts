import { Routes } from '@angular/router';
import { confirmarSalida } from './paginas/confirmar-salida.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Hoy · Repaso para entrevistas',
    loadComponent: () => import('./paginas/hoy').then((m) => m.Hoy),
  },
  {
    path: 'repaso',
    title: 'Repasar · Repaso para entrevistas',
    loadComponent: () => import('./paginas/repaso').then((m) => m.Repaso),
  },
  {
    path: 'preguntas',
    title: 'Preguntas · Repaso para entrevistas',
    loadComponent: () => import('./paginas/preguntas').then((m) => m.Preguntas),
  },
  {
    path: 'preguntas/nueva',
    title: 'Nueva pregunta · Repaso para entrevistas',
    canDeactivate: [confirmarSalida],
    loadComponent: () => import('./paginas/editor').then((m) => m.Editor),
  },
  {
    path: 'preguntas/:id/editar',
    title: 'Editar pregunta · Repaso para entrevistas',
    canDeactivate: [confirmarSalida],
    loadComponent: () => import('./paginas/editor').then((m) => m.Editor),
  },
  { path: '**', redirectTo: '' },
];
