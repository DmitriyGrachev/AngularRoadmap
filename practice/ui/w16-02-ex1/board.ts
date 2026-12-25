// Готовый файл: доска, которую правят прямо в строках. Сохраняет ваш IssueAutosave.
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import type { SaveState } from './autosave';
import { IssueAutosave } from './issue-autosave';

interface Issue { readonly id: string; readonly title: string; readonly status: string; readonly priority: string }
const STATUSES = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' }, PRIORITIES = { LOW: 'Низкая', MEDIUM: 'Средняя', HIGH: 'Высокая' };

@Component({
  selector: 'issue-board',
  template: `
    <p class="total" role="status">{{ autosave.unsaved() ? 'Не сохранено: ' + autosave.unsaved() : 'Всё сохранено' }}</p>
    <table>
      <thead><tr><th>Название</th><th>Статус</th><th>Срочность</th><th>Состояние</th></tr></thead>
      <tbody>
        @for (issue of issues(); track issue.id) {
          @let state = autosave.states().get(issue.id);
          <tr>
            <td><input [value]="issue.title" [attr.aria-label]="'Название ' + issue.id" (input)="autosave.change(issue.id, { title: title.value })" #title /></td>
            <td><select [attr.aria-label]="'Статус ' + issue.id" (change)="autosave.change(issue.id, { status: status.value })" #status>@for (item of statuses; track item[0]) { <option [value]="item[0]" [selected]="item[0] === issue.status">{{ item[1] }}</option> }</select></td>
            <td><select [attr.aria-label]="'Срочность ' + issue.id" (change)="autosave.change(issue.id, { priority: priority.value })" #priority>@for (item of priorities; track item[0]) { <option [value]="item[0]" [selected]="item[0] === issue.priority">{{ item[1] }}</option> }</select></td>
            <td class="state" [class.bad]="state?.kind === 'failed'">{{ text(state) }} @if (state?.kind === 'failed') { <button type="button" class="again" (click)="autosave.retry(issue.id)">Повторить</button> }</td>
          </tr>
        }
      </tbody>
    </table>
  `,
  styles: `
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 6px 8px 6px 0; text-align: left; vertical-align: top; }
    td input { width: 100%; box-sizing: border-box; min-width: 220px; }
    .state { min-width: 200px; color: #526975; }
    .bad { color: #9c2f1f; }
    .total { font-weight: 600; }
    :host { display: block; overflow-x: auto; padding: 4px; }
  `,
})
export class Board {
  protected readonly autosave = inject(IssueAutosave);
  protected readonly statuses = Object.entries(STATUSES);
  protected readonly priorities = Object.entries(PRIORITIES);
  protected readonly issues = toSignal(inject(HttpClient).get<{ items: Issue[] }>('/api/issues?size=6').pipe(map(({ items }) => items)), { initialValue: [] });

  protected text(state: SaveState | undefined): string {
    if (!state) return '';
    if (state.kind === 'failed') return `Не сохранено. ${state.error instanceof HttpErrorResponse ? state.error.error?.message ?? 'Сервер не отвечает.' : ''}`;
    return { saving: 'Сохраняем…', retrying: 'Сервер не отвечает, пробуем ещё', saved: 'Сохранено' }[state.kind];
  }
}
