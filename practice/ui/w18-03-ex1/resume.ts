import type { HttpInterceptorFn } from '@angular/common/http';

/** Вход закончился посреди работы: просит войти и повторяет запрос. Кто его отправил, ничего не заметит. */
export const resumeSession: HttpInterceptorFn = (request, next) => {
  // TODO
  return next(request);
};
