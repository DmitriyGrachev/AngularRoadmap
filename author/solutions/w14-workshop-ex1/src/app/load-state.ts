import { catchError, map, type Observable, of, startWith } from 'rxjs';
import { BadResponse } from './bad-response';
import { explain } from './explain';

/** Одно значение вместо трёх флагов: невозможные сочетания записать нельзя. */
export type LoadState<T> =
  | { kind: 'loading' }
  | { kind: 'ready'; value: T }
  /** canRetry: незнакомый ответ и через минуту останется незнакомым, повторять его незачем. */
  | { kind: 'failed'; message: string; canRetry: boolean };

/** Превращает запрос в поток состояний: сначала loading, затем ready или failed. */
export function toLoadState<T>(request$: Observable<T>): Observable<LoadState<T>> {
  return request$.pipe(
    map((value): LoadState<T> => ({ kind: 'ready', value })),
    startWith<LoadState<T>>({ kind: 'loading' }),
    catchError((error: unknown) => of<LoadState<T>>({ kind: 'failed', message: explain(error), canRetry: !(error instanceof BadResponse) })),
  );
}
