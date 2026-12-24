import type { Routes } from '@angular/router';
import { tidy } from './address';
import { Catalog } from './catalog';
import { catalogAddress } from './catalog-address';

export const routes: Routes = [
  // Без runGuardsAndResolvers смена одних параметров прошла бы мимо проверки.
  { path: 'catalog', component: Catalog, canActivate: [tidy(catalogAddress)], runGuardsAndResolvers: 'pathParamsOrQueryParamsChange', title: 'Каталог' },
];
