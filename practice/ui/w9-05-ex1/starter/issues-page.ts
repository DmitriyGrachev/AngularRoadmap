import { Component, inject, input } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { IssueApi } from './issue-api';
import { toLoadState } from './load-state';
import { type IssueStatus, STATUSES } from './models';

const LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

@Component({
  selector: 'issues-page',
  template: `
    <h2>Очередь</h2>
    <label>
      Статус
      <select #choice name="status">
        <option value="">Любой</option>
        @for (item of statuses; track item) { <option [value]="item">{{ labels[item] }}</option> }
      </select>
    </label>

    @let current = state();
    @switch (current.kind) {
      @case ('loading') { <p class="loading" role="status">Загружаем заявки…</p> }
      @case ('failed') { <p class="failed" role="alert">{{ current.message }}</p> }
      @case ('ready') {
        <ul>
          @for (issue of current.value.items; track issue.id) { <li class="issue">{{ issue.title }}</li> }
        </ul>
      }
    }
  `,
})
export class IssuesPage {
  /** Из адреса: /issues?status=OPEN&page=2. Страницы человек считает с единицы, сервер — с нуля. */
  readonly page = input<string>();
  readonly status = input<string>();

  protected readonly statuses = STATUSES;
  protected readonly labels = LABELS;
  private readonly api = inject(IssueApi);

  // TODO: запрос зависит от адреса, прежний запрос отменяется
  protected readonly state = toSignal(toLoadState(this.api.list({ page: 0 })), { requireSync: true });

  // TODO: выбор статуса, .pages, ссылки .prev и .next, несуществующая страница
}
