import { map, type Observable } from 'rxjs';

/** Одно значение вместо трёх флагов: невозможные сочетания записать нельзя. */
export type LoadState<T> =
  | { kind: 'loading' }
  | { kind: 'ready'; value: T }
  | { kind: 'failed'; message: string };

/** Превращает запрос в поток состояний: сначала loading, затем ready или failed. */
export function toLoadState<T>(request$: Observable<T>): Observable<LoadState<T>> {
  // TODO: ожидание и отказ, текст отказа берите из explain
  return request$.pipe(map(value => ({ kind: 'ready', value })));
}
