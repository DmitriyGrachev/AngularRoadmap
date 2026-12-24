import type { Routes } from '@angular/router';
import { IssueDetail } from './issue-detail';
import { IssuesList } from './issues-list';
import { NotFound } from './not-found';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'issues', component: IssuesList, title: 'Заявки' },
  { path: 'issues/:id', component: IssueDetail, title: route => `Заявка ${route.paramMap.get('id')}` },
  { path: '**', component: NotFound, title: 'Страница не найдена' },
];
