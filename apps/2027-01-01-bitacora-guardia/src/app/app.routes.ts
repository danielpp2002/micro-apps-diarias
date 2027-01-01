import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Atender · Bitácora de guardia',
    loadComponent: () => import('./paginas/atender').then((m) => m.Atender),
  },
  {
    path: 'registro',
    title: 'Registro · Bitácora de guardia',
    loadComponent: () => import('./paginas/registro').then((m) => m.Registro),
  },
  {
    path: 'registro/nueva',
    title: 'Agregar atención · Bitácora de guardia',
    loadComponent: () => import('./paginas/editor').then((m) => m.Editor),
  },
  {
    path: 'registro/:id',
    title: 'Corregir atención · Bitácora de guardia',
    loadComponent: () => import('./paginas/editor').then((m) => m.Editor),
  },
  {
    path: 'entrega',
    title: 'Entregar · Bitácora de guardia',
    loadComponent: () => import('./paginas/entrega').then((m) => m.Entrega),
  },
  { path: '**', redirectTo: '' },
];
