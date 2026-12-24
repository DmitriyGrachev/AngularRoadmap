import type { HttpInterceptorFn } from '@angular/common/http';

/** Номер, по которому запрос из браузера находят в журнале сервера. */
export const requestId: HttpInterceptorFn = (request, next) => {
  // TODO: заголовок X-Request-Id, только для адресов /api/
  return next(request);
};
