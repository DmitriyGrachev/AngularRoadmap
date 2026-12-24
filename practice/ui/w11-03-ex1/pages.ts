// Готовый файл: список и страница заявки.
import { Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { Issues } from './issues';

@Component({
  selector: 'issues-page',
  imports: [RouterLink],
  template: `
    <h1>Заявки</h1>
    <p><a routerLink="/issues/new">Новая заявка</a></p>
    @if (q(); as text) { <p>Поиск: «{{ text }}». <a routerLink="/issues">Показать все</a></p> }
    <ul>
      @for (issue of issues(); track issue.id) { <li><a [routerLink]="['/issues', issue.id]">{{ issue.id }}</a> {{ issue.title }}</li> }
    </ul>
    @if (issues()?.length === 0) { <p>Ничего не найдено.</p> }
  `,
})
export class IssuesPage {
  private readonly api = inject(Issues);
  readonly q = input<string>();
  protected readonly issues = toSignal(toObservable(this.q).pipe(switchMap(q => this.api.search(q))));
}

@Component({
  selector: 'issue-page',
  imports: [RouterLink],
  template: `
    @if (issue(); as issue) {
      <h1>{{ issue.title }}</h1>
      <p>{{ issue.id }}</p>
      <p>{{ issue.description || 'Описания нет.' }}</p>
    }
    <p><a routerLink="/issues">Все заявки</a></p>
  `,
})
export class IssuePage {
  private readonly api = inject(Issues);
  readonly id = input.required<string>();
  protected readonly issue = toSignal(toObservable(this.id).pipe(switchMap(id => this.api.find(id))));
}
