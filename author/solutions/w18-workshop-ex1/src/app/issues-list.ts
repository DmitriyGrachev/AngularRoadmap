import { Component, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { debounceTime, map, merge, scan, Subject, switchMap } from 'rxjs';
import { IssueAutosave } from './issue-autosave';
import { IssueRow } from './issue-row';
import { type IssueSort, pageCount, readQuery, SORTS } from './issue-query';
import { IssueService } from './issue.service';
import { advance, type ListStep, NOTHING } from './list-view';
import { PRIORITIES, PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './models';
import { PluralPipe } from './plural-pipe';
import { QuickStatus } from './quick-status';
import { SaveMark } from './save-mark';
import { Star } from './star';
import { StatusTotals } from './status-totals';
import { ViewsBar } from './views';

const SORT_LABELS: Record<IssueSort, string> = { new: 'Сначала новые', title: 'По названию', priority: 'По срочности' };

@Component({
  selector: 'app-issues-list',
  imports: [IssueRow, PluralPipe, QuickStatus, RouterLink, SaveMark, Star, StatusTotals, ViewsBar],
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
  protected readonly autosave = inject(IssueAutosave);
  private readonly router = inject(Router);

  protected readonly query = computed(() => readQuery({ status: this.status(), priority: this.priority(), q: this.q(), sort: this.sort(), page: this.page() }));

  /** Новый адрес или кнопка «Повторить» начинают загрузку, прежняя отменяется. */
  protected readonly attempt = signal(0);
  protected readonly show$ = new Subject<void>();
  protected readonly view = toSignal(
    merge(
      toObservable(computed(() => ({ query: this.query(), attempt: this.attempt() }))).pipe(switchMap(({ query }) => this.service.list(query))),
      this.show$.pipe(map((): ListStep => ({ kind: 'show' }))),
    ).pipe(scan(advance, NOTHING)),
    { initialValue: NOTHING },
  );
  protected readonly rows = computed(() => this.view().page?.items.map(issue => this.autosave.seen(issue)) ?? []);
  /** Строки, которых в новом ответе уже нет. */
  protected readonly moved = computed(() => {
    const { page, news } = this.view(), left = new Set(news?.items.map(({ id }) => id));
    return news ? page?.items.map(({ id }) => id).filter(id => !left.has(id)) ?? [] : [];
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
