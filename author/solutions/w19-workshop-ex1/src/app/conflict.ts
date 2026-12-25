import { catchError, type Observable, throwError } from 'rxjs';
import { problemOf } from './problem';
import type { Schema } from './schema';

/** Столько раз подряд отправляем сами. Дальше пусть решает человек. */
export const ATTEMPTS = 3;

/** Что записано на сервере сейчас, если он отказал из-за версии. Пришло извне, поэтому проверяем. null — отказ о другом. */
export function currentOf<T>(error: unknown, schema: Schema<T>): T | null {
  const { kind, current } = problemOf(error), checked = kind === 'conflict' ? schema(current) : null;
  return checked?.ok ? checked.value : null;
}

/** Для нажатий: что записать, решено, и чужие правки этому не мешают. Версия отстала — берём из отказа новую и пишем снова. */
export function writeOver<T, R>(known: T, schema: Schema<T>, write: (known: T) => Observable<R>, attempts = ATTEMPTS): Observable<R> {
  return write(known).pipe(catchError((error: unknown) => {
    const current = currentOf(error, schema);
    return current !== null && attempts > 1 ? writeOver(current, schema, write, attempts - 1) : throwError(() => error);
  }));
}
