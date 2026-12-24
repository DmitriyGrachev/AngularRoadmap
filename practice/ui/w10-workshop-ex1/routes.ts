import type { Routes } from '@angular/router';
import { CabinetPage } from './cabinet-page';
import { Frame } from './frame';

export const routes: Routes = [
  // TODO: /cabinet только для вошедших, /login, остальные адреса ведут в кабинет
  { path: '', component: Frame, children: [{ path: '', component: CabinetPage }] },
];
