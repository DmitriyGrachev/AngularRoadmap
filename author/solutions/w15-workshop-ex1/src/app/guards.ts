import { inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import type { IssueEditor } from './issue-editor';
import { Questions } from './questions';

/** Если правка не сохранена, решает человек. */
export const unsavedChanges: CanDeactivateFn<IssueEditor> = page => !page.hasChanges() || inject(Questions).leave();
