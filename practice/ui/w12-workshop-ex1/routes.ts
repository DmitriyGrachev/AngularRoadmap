// Готовый файл: один адрес, /issues.
import type { Routes } from '@angular/router';
import { IssueDesk } from './issue-desk';

export const routes: Routes = [
  { path: 'issues', component: IssueDesk },
  { path: '**', redirectTo: 'issues' },
];
