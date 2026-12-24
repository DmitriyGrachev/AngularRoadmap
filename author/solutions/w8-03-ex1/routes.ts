import type { Routes } from '@angular/router';
import { IssueListPage } from './issue-list-page';
import { IssuePage } from './issue-page';
import { NotFoundPage } from './not-found-page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'issues', component: IssueListPage, title: 'Заявки' },
  { path: 'issues/:id', component: IssuePage, title: route => `Заявка ${route.paramMap.get('id')}` },
  { path: '**', component: NotFoundPage, title: 'Страница не найдена' },
];
