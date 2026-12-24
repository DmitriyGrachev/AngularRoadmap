// Готовый файл: вопрос перед уходом, как на занятии w8-04.
import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { Questions } from './questions';

export const unsavedChanges: CanDeactivateFn<{ hasChanges(): boolean }> = page => !page.hasChanges() || inject(Questions).leave();
