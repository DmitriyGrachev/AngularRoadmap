import type { Routes } from '@angular/router';
import { IssueListPage } from './issue-list-page';

export const routes: Routes = [
  { path: 'issues', component: IssueListPage },
  // TODO: начальная страница, заявка по id, неизвестный адрес, заголовки вкладки
];
