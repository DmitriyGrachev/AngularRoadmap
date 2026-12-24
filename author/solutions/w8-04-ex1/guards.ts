import { inject } from '@angular/core';
import { type CanActivateFn, type CanDeactivateFn, type CanMatchFn, Router } from '@angular/router';
import type { ProfilePage } from './profile-page';
import { Questions } from './questions';
import { Session } from './session';

/** Пускает вошедших. Остальных — на /login?returnUrl=…, чтобы после входа вернуть обратно. */
export const signedIn: CanActivateFn = (route, state) =>
  inject(Session).user() !== null || inject(Router).createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

/** Раздел существует только для администратора. */
export const adminOnly: CanMatchFn = () => inject(Session).user()?.role === 'ADMIN';

/** Если текст не сохранён, решает человек. */
export const unsavedChanges: CanDeactivateFn<ProfilePage> = page => !page.hasChanges() || inject(Questions).leave();
