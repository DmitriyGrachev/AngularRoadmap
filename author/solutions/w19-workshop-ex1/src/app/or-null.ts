import { catchError, type MonoTypeOperatorFunction, of, throwError } from 'rxjs';
import { problemOf } from './problem';

/** «Такого нет» — ответ, а не сбой. 404 без нашего type — это уже не о том, что спрашивали. */
export const orNull = <T>(): MonoTypeOperatorFunction<T | null> => catchError((error: unknown) => problemOf(error).kind === 'not-found' ? of(null) : throwError(() => error));
