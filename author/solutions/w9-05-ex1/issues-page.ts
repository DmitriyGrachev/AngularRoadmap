import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { IssueApi } from './issue-api';
import { toLoadState } from './load-state';
import { type IssueQuery, type IssueStatus, STATUSES } from './models';

const LABELS: Record<IssueStatus, string> = { OPEN: 'Открыта', IN_PROGRESS: 'В работе', DONE: 'Закрыта' };

@Component({
  selector: 'issues-page',
  imports: [RouterLink],
  template: `
    <h2>Очередь</h2>
    <label>
      Статус
      <select #choice name="status" (change)="choose(choice.value)">
        <option value="">Любой</option>
        @for (item of statuses; track item) { <option [value]="item" [selected]="item === query().status">{{ labels[item] }}</option> }
      </select>
    </label>

    @let current = state();
    @switch (current.kind) {
      @case ('loading') { <p class="loading" role="status">Загружаем заявки…</p> }
      @case ('failed') { <p class="failed" role="alert">{{ current.message }}</p> }
      @case ('ready') {
        @let last = pages(current.value.total);
        <ul>
          @for (issue of current.value.items; track issue.id) { <li class="issue">{{ issue.title }}</li> }
        </ul>
        @if (number() > last) {
          <p class="no-page">Такой страницы нет. <a class="last" routerLink="." [queryParams]="address(last)" queryParamsHandling="merge">К последней</a></p>
        } @else {
          <nav aria-label="Страницы">
            @if (number() > 1) { <a class="prev" routerLink="." [queryParams]="address(number() - 1)" queryParamsHandling="merge">Назад</a> }
            <span class="pages">Страница {{ number() }} из {{ last }}</span>
            @if (number() < last) { <a class="next" routerLink="." [queryParams]="address(number() + 1)" queryParamsHandling="merge">Вперёд</a> }
          </nav>
        }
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
  private readonly router = inject(Router);

  protected readonly number = computed(() => { const page = Number(this.page()); return Number.isInteger(page) && page > 0 ? page : 1; });
  protected readonly query = computed<IssueQuery>(() => ({ page: this.number() - 1, status: STATUSES.find(status => status === this.status()) }));

  protected readonly state = toSignal(
    toObservable(this.query).pipe(switchMap(query => toLoadState(this.api.list(query)))),
    { initialValue: { kind: 'loading' as const } },
  );

  protected pages(total: number): number { return Math.max(1, Math.ceil(total / 10)); }

  /** Первую страницу в адрес не пишем: null убирает параметр. */
  protected address(page: number) { return { page: page > 1 ? page : null }; }

  /** Другой статус — другой список, поэтому снова первая страница. */
  protected choose(status: string): void {
    this.router.navigate([], { queryParams: { status: status || null, page: null }, queryParamsHandling: 'merge' });
  }
}
