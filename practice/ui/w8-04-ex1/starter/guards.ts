import type { CanActivateFn, CanDeactivateFn, CanMatchFn } from '@angular/router';
import type { ProfilePage } from './profile-page';

/** Пускает вошедших. Остальных — на /login?returnUrl=…, чтобы после входа вернуть обратно. */
export const signedIn: CanActivateFn = (route, state) => true; // TODO

/** Раздел существует только для администратора. */
export const adminOnly: CanMatchFn = () => true; // TODO

/** Если текст не сохранён, решает человек. */
export const unsavedChanges: CanDeactivateFn<ProfilePage> = page => true; // TODO
