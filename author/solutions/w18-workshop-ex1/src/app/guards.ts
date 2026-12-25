import { inject } from '@angular/core';
import { type CanActivateFn, type CanDeactivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { Questions } from './questions';
import { Session } from './session';

/** Любая страница, которой есть что терять. */
interface WithChanges { hasChanges(): boolean }

/** Если правка не сохранена, решает человек. */
export const unsavedChanges: CanDeactivateFn<WithChanges> = page => !page.hasChanges() || inject(Questions).leave();

/** Пускает вошедших. Остальных — на /login?returnUrl=…, чтобы после входа вернуть обратно. */
export const signedIn: CanActivateFn = (route, state) => {
  const session = inject(Session), router = inject(Router);
  // Ответ restore() мог быть получен давно, поэтому решает текущий user().
  return session.restore().pipe(
    map(() => session.user() !== null || router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } })),
  );
};
