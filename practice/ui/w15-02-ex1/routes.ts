import type { Routes } from '@angular/router';
import { Catalog } from './catalog';

export const routes: Routes = [
  { path: 'catalog', component: Catalog, title: 'Каталог' }, // TODO: tidy
];
