// Готовый файл: итог занятия w10-04.
import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { Session } from './session';

/** Ответ 401 посреди работы: вход истёк. Ведёт на /login и помнит, куда вернуться. */
export const sessionExpired: HttpInterceptorFn = (request, next) => {
  // Для /api/session ответ 401 — обычный: ещё не входили или неверный пароль.
  if (request.url === '/api/session') return next(request);
  const session = inject(Session), router = inject(Router);
  return next(request).pipe(tap({
    error: (error: unknown) => {
      if (!(error instanceof HttpErrorResponse && error.status === 401)) return;
      // Пять запросов могли получить 401 одновременно. Уходим один раз: после expire() никто не вошёл.
      if (!session.user()) return;
      session.expire();
      router.navigate(['/login'], { queryParams: { returnUrl: router.url, expired: true } });
    },
  }));
};
