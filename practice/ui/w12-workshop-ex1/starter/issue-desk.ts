import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatPaginatorModule, type PageEvent } from '@angular/material/paginator';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatSortModule } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { PAGE_SIZES, readQuery } from './parts/issue-query';
import { Issues } from './parts/issues';
import { type LoadState, toLoadState } from './parts/load-state';
import { type Issue, type Page, PRIORITY_LABELS, STATUS_LABELS } from './parts/models';

/** Рабочий экран: /issues?q=…&status=OPEN&sort=title&dir=asc&page=2&size=5. */
@Component({
  selector: 'issue-desk',
  imports: [DatePipe, MatButtonModule, MatPaginatorModule, MatProgressBarModule, MatSortModule, MatTableModule],
  templateUrl: './issue-desk.html',
  styleUrl: './issue-desk.scss',
})
export class IssueDesk {
  readonly q = input<string>();
  readonly status = input<string>();
  readonly sort = input<string>();
  readonly dir = input<string>();
  readonly page = input<string>();
  readonly size = input<string>();

  protected readonly sizes = PAGE_SIZES;
  protected readonly columns = ['title', 'status', 'priority', 'created'];
  private readonly issues = inject(Issues);
  private readonly router = inject(Router);

  protected readonly query = computed(() =>
    readQuery({ q: this.q(), status: this.status(), sort: this.sort(), dir: this.dir(), page: this.page(), size: this.size() }));
  private readonly attempt = signal(0);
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

  protected statusOf(issue: Issue): string { return STATUS_LABELS[issue.status]; }
  protected priorityOf(issue: Issue): string { return PRIORITY_LABELS[issue.priority]; }

  protected reload(): void {
    this.attempt.update(attempt => attempt + 1);
  }

  protected turn({ pageIndex, pageSize }: PageEvent): void {
    this.go({ page: pageIndex > 0 ? pageIndex + 1 : null, size: pageSize });
  }

  /** Меняет часть адреса. null убирает параметр. */
  protected go(queryParams: Record<string, string | number | null>): void {
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge' });
  }
}
