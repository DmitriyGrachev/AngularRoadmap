// Готовый файл: один и тот же список, без проверки ответа и с проверкой.
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import type { Observable, Subscription } from 'rxjs';
import { canRetry, explain } from './bad-response';
import type { Issue, IssuePage } from './issue.schema';
import { IssueApi } from './issue-api';

const STATUS_LABELS = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

@Component({
  selector: 'issue-table',
  imports: [DatePipe],
  template: `
    <table>
      <thead><tr><th>Номер</th><th>Тема</th><th>Статус</th><th>Создана</th><th>Ждёт</th></tr></thead>
      <tbody>
        @for (issue of issues(); track issue.id) {
          <tr><td>{{ issue.id }}</td><td>{{ issue.title }}</td><td>{{ labels[issue.status] }}</td><td>{{ issue.createdAt | date: 'dd.MM.yyyy' }}</td><td>{{ days(issue) }} дн.</td></tr>
        }
      </tbody>
    </table>
  `,
  styles: 'table { width: 100%; margin-top: 12px; border-collapse: collapse; font-size: .95rem; } th, td { padding: 6px 10px 6px 0; border-bottom: 1px solid #e3e9eb; text-align: left; } td:last-child { white-space: nowrap; }',
})
export class IssueTable {
  readonly issues = input.required<readonly Issue[]>();
  protected readonly labels = STATUS_LABELS;
  protected days(issue: Issue): number { return Math.floor((Date.now() - Date.parse(issue.createdAt)) / 86_400_000); }
}

type State = { kind: 'idle' | 'loading' } | { kind: 'ready'; page: IssuePage } | { kind: 'failed'; message: string; retry: boolean };

@Component({
  selector: 'issue-pane',
  imports: [IssueTable],
  template: `
    @let current = state();
    <button type="button" (click)="load()">Загрузить</button>
    @if (current.kind === 'loading') { <p>Загружаем…</p> }
    @if (current.kind === 'ready') { <issue-table [issues]="current.page.items.slice(0, 5)" /> }
    @if (current.kind === 'failed') {
      <p role="alert">{{ current.message }}</p>
      @if (current.retry) { <button type="button" (click)="load()">Повторить</button> } @else { <button type="button" (click)="reload()">Обновить страницу</button> }
    }
  `,
})
export class IssuePane {
  readonly checked = input.required<boolean>();
  private readonly http = inject(HttpClient);
  private readonly api = inject(IssueApi);
  protected readonly state = signal<State>({ kind: 'idle' });
  private active?: Subscription;

  protected load(): void {
    this.active?.unsubscribe();
    this.state.set({ kind: 'loading' });
    const page$: Observable<IssuePage> = this.checked() ? this.api.list() : this.http.get<IssuePage>('/api/issues');
    this.active = page$.subscribe({
      next: page => this.state.set({ kind: 'ready', page }),
      error: (error: unknown) => {
        this.state.set({ kind: 'failed', message: explain(error), retry: canRetry(error) });
        // Подробности — в консоль: по ним находят, что изменилось.
        if (!canRetry(error)) console.error((error as Error).message);
      },
    });
  }

  protected reload(): void { location.reload(); }
}
