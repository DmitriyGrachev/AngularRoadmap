import { asyncScheduler, catchError, concatMap, defer, EMPTY, map, type Observable, of, tap, throttleTime } from 'rxjs';

export type Reread<T> =
  | { readonly kind: 'ready'; readonly value: T }
  /** Прочитать не вышло. Следующий повод попробует снова. */
  | { readonly kind: 'failed'; readonly error: unknown };

/** Читает заново, когда есть повод: не чаще раза в pause миллисекунд и не больше одного чтения сразу. */
export function reread<T>(reason$: Observable<unknown>, read: () => Observable<T>, pause: number): Observable<Reread<T>> {
  return defer(() => {
    // Правду знает эта переменная: появился ли повод после начала последнего чтения. Очередь только напоминает.
    let wanted = false;
    return reason$.pipe(
      tap(() => { wanted = true; }),
      throttleTime(pause, asyncScheduler, { leading: true, trailing: true }),
      concatMap(() => {
        if (!wanted) return EMPTY;
        wanted = false;
        return defer(read).pipe(
          map((value): Reread<T> => ({ kind: 'ready', value })),
          catchError((error: unknown) => of<Reread<T>>({ kind: 'failed', error })),
        );
      }),
    );
  });
}
