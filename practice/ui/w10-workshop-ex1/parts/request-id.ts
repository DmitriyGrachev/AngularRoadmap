// Готовый файл: итог занятия w10-03.
import type { HttpInterceptorFn } from '@angular/common/http';

/** Номер, по которому запрос из браузера находят в журнале сервера. */
export const requestId: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith('/api/')) return next(request);
  return next(request.clone({ setHeaders: { 'X-Request-Id': crypto.randomUUID() } }));
};
