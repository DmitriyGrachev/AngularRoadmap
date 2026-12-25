// Готовый файл: коллега в соседнем окне. Читает заявку и тут же правит её, как это сделала бы другая страница.
import { Component, inject, input, signal } from '@angular/core';
import { switchMap } from 'rxjs';
import type { Draft, Issue } from './issue';
import { IssueApi } from './issue-api';

@Component({
  selector: 'busy-colleague',
  template: `
    <p>Коллега открыл ту же заявку.</p>
    <button type="button" (click)="priority()">Сменить срочность</button>
    <button type="button" (click)="description()">Дописать описание</button>
    <button type="button" (click)="title()">Переименовать</button>
    <p role="status">{{ told() }}</p>
  `,
})
export class BusyColleague {
  readonly issueId = input.required<string>();
  private readonly api = inject(IssueApi);
  protected readonly told = signal('');
  private count = 0;

  protected priority(): void { this.change(({ priority }) => ({ priority: priority === 'HIGH' ? 'LOW' : 'HIGH' })); }
  protected description(): void { this.change(({ description }) => ({ description: `${description} Дописал коллега, ${++this.count}.` })); }
  protected title(): void { this.change(({ title }) => ({ title: `${title.replace(/, правка \d+$/, '')}, правка ${++this.count}` })); }

  private change(next: (issue: Issue) => Partial<Draft>): void {
    this.api.one(this.issueId()).pipe(switchMap(issue => this.api.change(issue.id, { ...next(issue), version: issue.version }))).subscribe({
      next: ({ version }) => this.told.set(`Записано, версия ${version ?? 'неизвестна: сервер её не присылает'}.`),
      error: () => this.told.set('Не получилось. Нажмите ещё раз.'),
    });
  }
}
