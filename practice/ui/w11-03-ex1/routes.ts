// Готовый файл: адреса страниц.
import type { Routes } from '@angular/router';
import { CreatePage } from './create-page';
import { IssuePage, IssuesPage } from './pages';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'issues', component: IssuesPage, title: 'Заявки' },
  // Раньше, чем :id. Иначе new станет номером заявки.
  { path: 'issues/new', component: CreatePage, title: 'Новая заявка' },
  { path: 'issues/:id', component: IssuePage, title: 'Заявка' },
];
