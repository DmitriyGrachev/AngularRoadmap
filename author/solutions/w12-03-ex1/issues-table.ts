import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule, type Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { Issues } from './issues';
import { type LoadState, toLoadState } from './load-state';
import { type Issue, type IssueQuery, type Page, PAGE_SIZES, PRIORITY_LABELS, SORT_KEYS, STATUS_LABELS } from './models';

/** Список заявок. Порядок и страница живут в адресе: /issues?sort=title&dir=asc&page=2&size=5. */
@Component({
  selector: 'issues-table',
  imports: [DatePipe, MatButtonModule, MatPaginatorModule, MatProgressBarModule, MatSortModule, MatTableModule, RouterLink],
  templateUrl: './issues-table.html',
  styleUrl: './issues-table.scss',
})
export class IssuesTable {
  readonly sort = input<string>();
  readonly dir = input<string>();
  /** Человек считает страницы с единицы. */
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly columns = ['title', 'status', 'priority', 'created'];
  protected readonly sizes = PAGE_SIZES;
  private readonly issues = inject(Issues);
  private readonly router = inject(Router);

  /** Адрес пишет человек, поэтому непонятные значения заменяем обычными. */
  protected readonly query = computed<IssueQuery>(() => {
    const page = Number(this.page()), size = Number(this.size());
    return {
      page: Number.isInteger(page) && page > 0 ? page - 1 : 0,
      size: PAGE_SIZES.includes(size) ? size : 10,
      sort: SORT_KEYS.find(key => key === this.sort()) ?? 'created',
      dir: this.dir() === 'asc' ? 'asc' : 'desc',
    };
  });

  protected readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ query: this.query(), attempt: this.attempt() }))).pipe(
      switchMap(({ query }) => toLoadState(this.issues.list(query))),
    ),
    { initialValue: { kind: 'loading' as const } },
  );
  protected readonly busy = computed(() => this.state().kind === 'loading');

  /** Последняя пришедшая страница. Пока едет новая, на экране остаётся она. */
  protected readonly shown = linkedSignal<LoadState<Page<Issue>>, Page<Issue> | null>({
    source: this.state,
    computation: (state, previous) => state.kind === 'ready' ? state.value : previous?.value ?? null,
  });

  // В образце matCellDef строка имеет тип any. Метод с типом возвращает проверку компилятору.
  protected statusOf(issue: Issue): string { return STATUS_LABELS[issue.status]; }
  protected priorityOf(issue: Issue): string { return PRIORITY_LABELS[issue.priority]; }

  /** Другой порядок — другой список, поэтому снова первая страница. */
  protected reorder({ active, direction }: Sort): void {
    this.go({ sort: active, dir: direction, page: null });
  }

  protected turn({ pageIndex, pageSize }: PageEvent): void {
    this.go({ page: pageIndex > 0 ? pageIndex + 1 : null, size: pageSize });
  }

  private go(queryParams: Record<string, string | number | null>): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }
}
