// Готовый файл: список и страница заявки.
import { Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { Issues } from './issues';
import { PRIORITIES } from './models';

@Component({
  selector: 'issues-page',
  imports: [RouterLink],
  template: `
    <h1>Заявки</h1>
    <ul>
      @for (issue of issues(); track issue.id) { <li><a [routerLink]="['/issues', issue.id]">{{ issue.id }}</a> {{ issue.title }}</li> }
    </ul>
  `,
})
export class IssuesPage {
  protected readonly issues = toSignal(inject(Issues).search());
}

@Component({
  selector: 'issue-page',
  imports: [RouterLink],
  template: `
    @if (issue(); as issue) {
      <h1>{{ issue.title }}</h1>
      <p>{{ issue.id }}, срочность: {{ label(issue.priority) }}</p>
      <p>{{ issue.description || 'Описания нет.' }}</p>
      <p><a [routerLink]="['/issues', issue.id, 'edit']">Изменить</a></p>
    }
    <p><a routerLink="/issues">Все заявки</a></p>
  `,
})
export class IssuePage {
  private readonly api = inject(Issues);
  readonly id = input.required<string>();
  protected readonly issue = toSignal(toObservable(this.id).pipe(switchMap(id => this.api.find(id))));
  protected label(priority: string): string { return PRIORITIES.find(({ value }) => value === priority)?.label ?? priority; }
}
