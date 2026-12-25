import { computed, type Signal, signal } from '@angular/core';
import { catchError, concatMap, debounceTime, defer, EMPTY, groupBy, mergeMap, type Observable, retry, Subject, tap, throwError, timer } from 'rxjs';

export type SaveState =
  /** Есть несохранённое: запрос идёт или вот-вот уйдёт. */
  | { readonly kind: 'saving' }
  /** Сервер временно не отвечает, следующая попытка будет сама. */
  | { readonly kind: 'retrying'; readonly error: unknown }
  | { readonly kind: 'saved' }
  /** Сами не справимся: нужен человек. */
  | { readonly kind: 'failed'; readonly error: unknown };

export interface AutosaveOptions {
  /** Сколько миллисекунд тишины ждать после правки. */
  readonly pause: number;
  /** Паузы перед повторами: [1000, 2000, 4000] — не больше трёх. */
  readonly retries: readonly number[];
  /** Пройдёт ли такой отказ сам. */
  readonly temporary: (error: unknown) => boolean;
}

/** Сохраняет правки сам. P — часть полей: { title: 'Новое' }. */
export class Autosave<P extends object> {
  /** Всё, что сервер ещё не подтвердил. Правду знает этот словарь, очередь только напоминает. */
  private readonly pending = signal<ReadonlyMap<string, P>>(new Map());
  /** Экран показывает это поверх ответов сервера. */
  readonly patches: Signal<ReadonlyMap<string, P>> = this.pending.asReadonly();
  private readonly wanted$ = new Subject<string>();
  private readonly all = signal<ReadonlyMap<string, SaveState>>(new Map());
  readonly states: Signal<ReadonlyMap<string, SaveState>> = this.all.asReadonly();
  /** Сколько записей сервер ещё не подтвердил. */
  readonly unsaved = computed(() => [...this.states().values()].filter(({ kind }) => kind !== 'saved').length);

  /** save отправляет одну запись и завершается, как HttpClient. */
  constructor(
    private readonly save: (id: string, patch: P) => Observable<unknown>,
    private readonly options: AutosaveOptions,
  ) {
    this.wanted$.pipe(
      groupBy(id => id),
      mergeMap(one$ => one$.pipe(
        debounceTime(this.options.pause),
        concatMap(id => this.send(id)),
      )),
    ).subscribe();
  }

  /** Человек изменил поля. */
  change(id: string, patch: P): void {
    this.keep(id, { ...this.pending().get(id), ...patch } as P);
    this.show(id, { kind: 'saving' });
    this.wanted$.next(id);
  }

  /** Человек нажал «Повторить». */
  retry(id: string): void {
    if (!this.pending().has(id)) return;
    this.show(id, { kind: 'saving' });
    this.wanted$.next(id);
  }

  /** Человек передумал сохранять. */
  undo(id: string): void {
    this.keep(id, null);
    this.all.update(states => new Map([...states].filter(([other]) => other !== id)));
  }

  private send(id: string): Observable<unknown> {
    // defer — внутри retry: каждая попытка берёт то, что не сохранено сейчас, а не то, что было вначале.
    return defer(() => {
      const patch = this.pending().get(id);
      if (!patch) return EMPTY;
      return this.save(id, patch).pipe(tap({ complete: () => this.confirm(id, patch) }));
    }).pipe(
      retry({
        count: this.options.retries.length,
        delay: (error: unknown, attempt) => {
          if (!this.options.temporary(error)) return throwError(() => error);
          this.show(id, { kind: 'retrying', error });
          return timer(this.options.retries[attempt - 1]);
        },
      }),
      catchError((error: unknown) => {
        this.show(id, { kind: 'failed', error });
        return EMPTY;
      }),
    );
  }

  /** Сервер принял patch. Поля, которые успели измениться ещё раз, остаются несохранёнными. */
  private confirm(id: string, patch: P): void {
    const rest = Object.entries(this.pending().get(id) ?? {}).filter(([name, value]) => value !== patch[name as keyof P]);
    this.keep(id, rest.length ? Object.fromEntries(rest) as P : null);
    this.show(id, { kind: rest.length ? 'saving' : 'saved' });
  }

  private keep(id: string, patch: P | null): void {
    this.pending.update(pending => new Map([...pending].filter(([other]) => other !== id).concat(patch ? [[id, patch]] : [])));
  }

  private show(id: string, state: SaveState): void {
    this.all.update(states => new Map(states).set(id, state));
  }
}
