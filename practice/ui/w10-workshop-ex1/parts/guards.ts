// Готовый файл: итог занятия w10-04.
import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Session } from './session';

/** Пускает вошедших. Остальных — на /login?returnUrl=…, чтобы после входа вернуть обратно. */
export const signedIn: CanActivateFn = (route, state) => {
  const session = inject(Session), router = inject(Router);
  // Ответ restore() мог быть получен давно, поэтому решает текущий user().
  return session.restore().pipe(
    map(() => session.user() !== null || router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })),
  );
};
