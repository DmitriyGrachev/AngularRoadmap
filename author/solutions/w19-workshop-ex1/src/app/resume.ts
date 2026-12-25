import { HttpErrorResponse, type HttpInterceptorFn, HttpXsrfTokenExtractor } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { BACKGROUND } from './background';
import { Session } from './session';
import { SignInAgain } from './sign-in-again';

/** Вход закончился посреди работы: просит войти и повторяет запрос. Кто его отправил, ничего не заметит. */
export const resumeSession: HttpInterceptorFn = (request, next) => {
  // Для самого входа 401 — обычный ответ: пароль неверный или никто ещё не входил.
  if (request.url === '/api/session') return next(request);
  const session = inject(Session), again = inject(SignInAgain), token = inject(HttpXsrfTokenExtractor);
  const visit = session.visits();

  const repeat = () => {
    // Angular поставил метку до нас, и она от прежнего входа. После нового входа она другая.
    const fresh = request.method === 'GET' ? null : token.getToken();
    return next(fresh ? request.clone({ setHeaders: { 'X-XSRF-TOKEN': fresh } }) : request);
  };

  return next(request).pipe(catchError((error: unknown) => {
    if (!(error instanceof HttpErrorResponse && error.status === 401) || !session.user()) return throwError(() => error);
    // Ответ опоздал: пока он шёл, человек уже вошёл снова.
    if (session.visits() !== visit) return repeat();
    again.needed.set(true);
    // Окно посреди чужой фразы хуже, чем устаревшее число.
    if (request.context.get(BACKGROUND)) return throwError(() => error);
    return again.ask().pipe(switchMap(entered => entered ? repeat() : throwError(() => error)));
  }));
};
