import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { defer, EMPTY, filter, mergeMap, type Observable, Subject, takeUntil, tap } from 'rxjs';
import { IssueService } from './issue.service';
import { type LoadState, toLoadState } from './load-state';
import type { Issue } from './models';
import { Saved } from './saved';

/** Сервер берёт три запроса сразу. Одно место остаётся остальному приложению. */
const LIMIT = 2;

/** waiting — очередь ещё не дошла. ready с null — такой заявки больше нет. */
export type SavedState = { kind: 'waiting' } | LoadState<Issue | null>;
const WAITING: SavedState = { kind: 'waiting' };

/** Загружает избранное по очереди. Живёт вместе со страницей: уход отменяет всё начатое. */
@Injectable()
export class SavedIssues {
  private readonly saved = inject(Saved);
  private readonly service = inject(IssueService);
  private readonly states = signal<ReadonlyMap<string, SavedState>>(new Map());
  /** Пожелания «загрузи этот номер». Нужен ли он ещё, решает load, когда дойдёт очередь. */
  private readonly queue$ = new Subject<string>();
  private readonly removed$ = new Subject<string>();

  /** Строки в порядке избранного, а не в порядке ответов. */
  readonly rows = computed(() => this.saved.ids().map(id => ({ id, state: this.states().get(id) ?? WAITING })));
  /** Сколько ответов ещё ждём. */
  readonly left = computed(() => this.select(state => state.kind === 'waiting' || state.kind === 'loading').length);
  readonly failed = computed(() => this.select(state => state.kind === 'failed'));
  readonly retryable = computed(() => this.select(state => state.kind === 'failed' && state.canRetry));
  readonly gone = computed(() => this.select(state => state.kind === 'ready' && !state.value));

  constructor() {
    this.queue$.pipe(mergeMap(id => this.load(id), LIMIT), takeUntilDestroyed()).subscribe();
    effect(() => {
      const ids = this.saved.ids();
      untracked(() => this.follow(ids));
    });
  }

  retry(...ids: string[]): void {
    this.states.update(states => new Map([...states, ...ids.map(id => [id, WAITING] as const)]));
    for (const id of ids) this.queue$.next(id);
  }

  private select(matches: (state: SavedState) => boolean): string[] {
    return this.rows().filter(({ state }) => matches(state)).map(({ id }) => id);
  }

  /** Избранное изменилось, здесь или в другой вкладке. Прежние строки не трогаем. */
  private follow(ids: readonly string[]): void {
    const before = this.states(), after = new Map(ids.map(id => [id, before.get(id) ?? WAITING]));
    this.states.set(after);
    for (const id of before.keys()) if (!after.has(id)) this.removed$.next(id);
    for (const id of after.keys()) if (!before.has(id)) this.queue$.next(id);
  }

  private load(id: string): Observable<SavedState> {
    return defer(() => {
      // Пока номер стоял в очереди, заявку могли убрать или загрузить по другому пожеланию.
      if (this.states().get(id)?.kind !== 'waiting') return EMPTY;
      return toLoadState(this.service.get(id)).pipe(
        tap(state => this.states.update(states => new Map(states).set(id, state))),
        takeUntil(this.removed$.pipe(filter(removed => removed === id))),
      );
    });
  }
}
