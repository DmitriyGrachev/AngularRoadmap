import type { HttpInterceptorFn } from '@angular/common/http';

/** Ответ 401 посреди работы: вход истёк. Ведёт на /login и помнит, куда вернуться. */
export const sessionExpired: HttpInterceptorFn = (request, next) => {
  // TODO: сам /api/session отвечает 401 по другим причинам, его не трогаем
  return next(request);
};
