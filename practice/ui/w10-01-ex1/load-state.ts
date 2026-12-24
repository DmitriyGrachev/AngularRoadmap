// Готовый файл: итог занятия w9-03.
import { catchError, map, type Observable, of, startWith } from 'rxjs';
import { explain } from './explain';

/** Одно значение вместо трёх флагов: невозможные сочетания записать нельзя. */
export type LoadState<T> =
  | { kind: 'loading' }
  | { kind: 'ready'; value: T }
  | { kind: 'failed'; message: string };

/** Превращает запрос в поток состояний: сначала loading, затем ready или failed. */
export function toLoadState<T>(request$: Observable<T>): Observable<LoadState<T>> {
  return request$.pipe(
    map((value): LoadState<T> => ({ kind: 'ready', value })),
    startWith<LoadState<T>>({ kind: 'loading' }),
    catchError((error: unknown) => of<LoadState<T>>({ kind: 'failed', message: explain(error) })),
  );
}
