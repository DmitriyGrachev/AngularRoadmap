import type { Routes } from '@angular/router';

/** Страница подборок загружается, только когда её открыли. */
export const viewsRoutes: Routes = [
  { path: '', loadComponent: () => import('./views-page').then(({ ViewsPage }) => ViewsPage), title: 'Подборки' },
];
