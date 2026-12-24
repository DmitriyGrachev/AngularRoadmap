import { catchError, from, map, mergeMap, type Observable, of, toArray } from 'rxjs';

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
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError(`Предел — целое число от 1, получено: ${limit}`);
  const results = new Array<R>(items.length);
  const stop = new AbortController();
  let next = 0;

  // Дорожка берёт следующий элемент, как только освободилась. Дорожек столько, сколько разрешено запросов.
  const lane = async (): Promise<void> => {
    try {
      while (next < items.length && !stop.signal.aborted) {
        const index = next++;
        results[index] = await worker(items[index], index, stop.signal);
      }
    } catch (error) {
      stop.abort(error);
      throw error;
    }
  };

  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, lane));
  return results;
}

/** То же для потоков. Отписка и первый отказ отменяют начатые запросы. */
export function loadInOrder<T, R>(items: readonly T[], limit: number, load: (item: T) => Observable<R>): Observable<R[]> {
  return from(items).pipe(
    mergeMap((item, index) => load(item).pipe(map(value => ({ index, value }))), limit),
    toArray(),
    map(answers => answers.sort((a, b) => a.index - b.index).map(({ value }) => value)),
  );
}

/** Итог каждого элемента, как только он известен. Отказ одного не мешает остальным. */
export function loadEach<T, R>(items: readonly T[], limit: number, load: (item: T) => Observable<R>): Observable<Outcome<T, R>> {
  return from(items).pipe(
    mergeMap(item => load(item).pipe(
      map((value): Outcome<T, R> => ({ item, ok: true, value })),
      catchError((error: unknown) => of<Outcome<T, R>>({ item, ok: false, error })),
    ), limit),
  );
}
