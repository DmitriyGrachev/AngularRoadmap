import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { Questions } from './questions';

/** Любая страница, которой есть что терять. */
interface WithChanges { hasChanges(): boolean }

/** Если правка не сохранена, решает человек. */
export const unsavedChanges: CanDeactivateFn<WithChanges> = page => !page.hasChanges() || inject(Questions).leave();
