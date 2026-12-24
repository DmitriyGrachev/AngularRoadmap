import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, Subject, switchMap } from 'rxjs';
import { IssueRow } from './issue-row';
import { type IssueSort, pageCount, readQuery, SORTS } from './issue-query';
import { IssueService } from './issue.service';
import { type LoadState, toLoadState } from './load-state';
import { type Issue, type Page, PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './models';
import { PluralPipe } from './plural-pipe';
import { Star } from './star';
import { StatusTotals } from './status-totals';
import { ViewsBar } from './views';

const SORT_LABELS: Record<IssueSort, string> = { new: 'Сначала новые', title: 'По названию', priority: 'По срочности' };

@Component({
  selector: 'app-issues-list',
  imports: [IssueRow, PluralPipe, RouterLink, Star, StatusTotals, ViewsBar],
  templateUrl: './issues-list.html',
})
export class IssuesList {
  /** Из адреса: /issues?status=OPEN&q=письмо&page=2. Там может быть что угодно. */
  readonly status = input<string>();
  readonly priority = input<string>();
  readonly q = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly sorts = SORTS;
  protected readonly sortLabels = SORT_LABELS;
  protected readonly pageCount = pageCount;
  private readonly service = inject(IssueService);
  private readonly router = inject(Router);

  protected readonly query = computed(() => readQuery({ status: this.status(), priority: this.priority(), q: this.q(), sort: this.sort(), page: this.page() }));

  /** Новый адрес или кнопка «Повторить» начинают загрузку, прежняя отменяется. */
  protected readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ query: this.query(), attempt: this.attempt() }))).pipe(
      switchMap(({ query }) => toLoadState(this.service.list(query))),
    ),
    { initialValue: { kind: 'loading' as const } },
  );

  /** Прежний ответ остаётся на экране, пока грузится следующий: страница не мигает. */
  protected readonly shown = linkedSignal<LoadState<Page<Issue>>, Page<Issue> | null>({
    source: this.state,
    computation: (state, previous) => state.kind === 'ready' ? state.value : state.kind === 'loading' ? previous?.value ?? null : null,
  });

  /** Набранный текст. В адрес он попадает, когда человек перестал печатать. */
  protected readonly typed$ = new Subject<string>();

  constructor() {
    this.typed$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(q => this.change({ q: q || null }, true));
  }

  /** null убирает параметр. Другой отбор или порядок — снова первая страница. */
  protected change(queryParams: Record<string, string | null>, replaceUrl = false): void {
    this.router.navigate([], { queryParams: { ...queryParams, page: null }, queryParamsHandling: 'merge', replaceUrl });
  }

  protected reset(): void {
    this.router.navigate([], { queryParams: {} });
  }

  protected address(page: number) {
    return { page: page > 1 ? page : null };
  }
}
