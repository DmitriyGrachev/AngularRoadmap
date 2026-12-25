import { catchError, map, type Observable, of, startWith } from 'rxjs';
import { BadResponse } from './bad-response';
import { explain } from './explain';
import type { Reading } from './read-cache';
import type { Reread } from './reread';

/** canRetry: незнакомый ответ и через минуту останется незнакомым, повторять его незачем. */
export interface Problem { readonly message: string; readonly canRetry: boolean }

/** Одно значение вместо трёх флагов: невозможные сочетания записать нельзя. */
export type LoadState<T> =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly value: T }
  | { readonly kind: 'failed' } & Problem;

/** То же, когда есть что показать до ответа. */
export type LiveState<T> =
  | LoadState<T>
  /** Запомненное. Человек ждёт новый ответ. */
  | { readonly kind: 'updating'; readonly value: T }
  /** Запомненное. Обновить не вышло. */
  | { readonly kind: 'outdated'; readonly value: T } & Problem;

const problemOf = (error: unknown): Problem => ({ message: explain(error), canRetry: !(error instanceof BadResponse) });

/** Превращает запрос в поток состояний: сначала loading, затем ready или failed. */
export function toLoadState<T>(request$: Observable<T>): Observable<LoadState<T>> {
  return request$.pipe(
    map((value): LoadState<T> => ({ kind: 'ready', value })),
    startWith<LoadState<T>>({ kind: 'loading' }),
    catchError((error: unknown) => of<LoadState<T>>({ kind: 'failed', ...problemOf(error) })),
  );
}

/** Первое чтение человек видит, остальные идут молча: их никто не просил. */
export function toLiveState<T>(answers$: Observable<Reread<Reading<T>>>): Observable<LiveState<T>> {
  return answers$.pipe(
    map((answer, index): LiveState<T> => {
      if (answer.kind === 'failed') return { kind: 'failed', ...problemOf(answer.error) };
      const reading = answer.value;
      if (reading.kind === 'outdated') return { kind: 'outdated', value: reading.value, ...problemOf(reading.error) };
      return { kind: reading.kind === 'updating' && index === 0 ? 'updating' : 'ready', value: reading.value };
    }),
    startWith<LiveState<T>>({ kind: 'loading' }),
  );
}
