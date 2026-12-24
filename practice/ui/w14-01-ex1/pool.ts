import type { Observable } from 'rxjs';

/** Итог одного элемента: значение или отказ. */
export type Outcome<T, R> =
  | { readonly item: T; readonly ok: true; readonly value: R }
  | { readonly item: T; readonly ok: false; readonly error: unknown };

/** Результаты в порядке items. Первый отказ останавливает остальных: новые не начинаются, начатые получают сигнал. */
export async function mapConcurrent<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T, index: number, signal: AbortSignal) => Promise<R>,
): Promise<R[]> {
  // TODO: сейчас все запросы уходят сразу, а сигнал никто не подаёт
  const stop = new AbortController();
  return Promise.all(items.map((item, index) => worker(item, index, stop.signal)));
}

/** То же для потоков. Отписка и первый отказ отменяют начатые запросы. */
export function loadInOrder<T, R>(items: readonly T[], limit: number, load: (item: T) => Observable<R>): Observable<R[]> {
  // TODO: не больше limit запросов, ответы — в порядке items
  throw new Error('loadInOrder ещё не написана');
}

/** Итог каждого элемента, как только он известен. Отказ одного не мешает остальным. */
export function loadEach<T, R>(items: readonly T[], limit: number, load: (item: T) => Observable<R>): Observable<Outcome<T, R>> {
  // TODO: отказ — такой же итог, а не ошибка всего потока
  throw new Error('loadEach ещё не написана');
}
