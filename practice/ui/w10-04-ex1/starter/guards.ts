import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { Session } from './session';

/** Пускает вошедших. Остальных — на /login?returnUrl=…, чтобы после входа вернуть обратно. */
export const signedIn: CanActivateFn = (route, state) =>
  // TODO: после F5 мы ещё не знаем, кто вошёл. Сначала дождитесь ответа сервера
  inject(Session).user() !== null || inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });
