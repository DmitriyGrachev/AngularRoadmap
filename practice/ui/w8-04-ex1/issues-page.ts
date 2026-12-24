// Готовый файл: список заявок.
import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ISSUES } from './issues';

@Component({
  selector: 'issues-page',
  imports: [RouterLink],
  template: `
    <h1>Заявки</h1>
    <ul>
      @for (issue of issues; track issue.id) {
        <li><a [routerLink]="['/issues', issue.id]">{{ issue.title }}</a></li>
      }
      <li><a routerLink="/issues/ISS-999">Удалённая заявка</a></li>
    </ul>
  `,
})
export class IssuesPage {
  protected readonly issues = ISSUES;
}
