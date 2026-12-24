// Готовый файл
import type { Routes } from '@angular/router';
import { IssuesPage } from './issues-page';

export const routes: Routes = [
  { path: 'issues', component: IssuesPage },
  { path: '**', redirectTo: 'issues' },
];
