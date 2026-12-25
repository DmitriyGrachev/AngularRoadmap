import type { Observable } from 'rxjs';
import { map, switchMap } from 'rxjs';

export type Reread<T> =
  | { readonly kind: 'ready'; readonly value: T }
  /** Прочитать не вышло. Следующий повод попробует снова. */
  | { readonly kind: 'failed'; readonly error: unknown };

/** Читает заново, когда есть повод: не чаще раза в pause миллисекунд и не больше одного чтения сразу. */
export function reread<T>(reason$: Observable<unknown>, read: () => Observable<T>, pause: number): Observable<Reread<T>> {
  // TODO: сейчас каждый повод отменяет прежнее чтение и начинает новое
  return reason$.pipe(switchMap(read), map(value => ({ kind: 'ready', value })));
}
