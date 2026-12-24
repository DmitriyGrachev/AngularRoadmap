import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { Issues } from './issues';
import { type LoadState, toLoadState } from './load-state';
import type { Issue, IssueQuery, Page } from './models';

/** Список заявок. Порядок и страница живут в адресе: /issues?sort=title&dir=asc&page=2&size=5. */
@Component({
  selector: 'issues-table',
  imports: [RouterLink],
  templateUrl: './issues-table.html',
  styleUrl: './issues-table.scss',
})
export class IssuesTable {
  readonly sort = input<string>();
  readonly dir = input<string>();
  /** Человек считает страницы с единицы. */
  readonly page = input<string>();
  readonly size = input<string>();

  private readonly issues = inject(Issues);

  /** Адрес пишет человек, поэтому непонятные значения заменяем обычными. */
  protected readonly query = computed<IssueQuery>(() => ({ page: 0, size: 10, sort: 'created', dir: 'desc' }));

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
}
