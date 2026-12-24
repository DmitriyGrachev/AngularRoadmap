// Готовый файл: маршруты раздела. С какого адреса они начинаются, решает тот, кто их подключит.
import type { Routes } from '@angular/router';
import { AdminSection, LogPage, UsersPage } from './admin-pages';

const adminRoutes: Routes = [
  {
    path: '',
    component: AdminSection,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'users' },
      { path: 'users', component: UsersPage, title: 'Сотрудники' },
      { path: 'log', component: LogPage, title: 'Журнал' },
    ],
  },
];
export default adminRoutes;
