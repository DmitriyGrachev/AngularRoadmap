// Готовый файл: список и место для страницы заявки.
import { Component, input } from '@angular/core';
import { RouterLink, type Routes } from '@angular/router';
import { IssuesTable } from './issues-table';

@Component({
  selector: 'issue-stub',
  imports: [RouterLink],
  template: `
    <h2>Заявка {{ id() }}</h2>
    <p><a routerLink="/issues" queryParamsHandling="preserve">К списку</a> — порядок и страница должны остаться прежними.</p>
  `,
})
export class IssueStub {
  readonly id = input.required<string>();
}

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'issues' },
  { path: 'issues', component: IssuesTable },
  { path: 'issues/:id', component: IssueStub },
];
