import type { Routes } from '@angular/router';
import { IssuesList } from './issues-list';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'issues', component: IssuesList, title: 'Заявки' },
];
