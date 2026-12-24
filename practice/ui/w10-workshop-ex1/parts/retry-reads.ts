// Готовый файл: итог занятия w10-03.
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject, InjectionToken } from '@angular/core';
import { retry, throwError, timer } from 'rxjs';

/** Пауза перед первым повтором. Перед вторым — вдвое дольше. */
export const RETRY_DELAY = new InjectionToken<number>('RETRY_DELAY', { factory: () => 300 });

/** Перегруженный сервер (503) просит подождать. Чтение можно повторить, запись — нет. */
export const retryReads: HttpInterceptorFn = (request, next) => {
  if (request.method !== 'GET') return next(request);
  const pause = inject(RETRY_DELAY);
  return next(request).pipe(retry({
    count: 2,
    delay: (error: unknown, attempt) => error instanceof HttpErrorResponse && error.status === 503 ? timer(pause * attempt) : throwError(() => error),
  }));
};
