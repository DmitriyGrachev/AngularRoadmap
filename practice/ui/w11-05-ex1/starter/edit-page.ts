import { Component, input, signal } from '@angular/core';
import { IssueForm } from './issue-form';
import type { Issue, IssueDraft } from './models';

@Component({
  selector: 'edit-page',
  imports: [IssueForm],
  template: `
    <h1>Правка заявки {{ id() }}</h1>
    <issue-form [issue]="issue()" />
  `, // TODO: загрузка, отказ, сохранение, «Изменений нет»
})
export class EditPage {
  /** Приходит из адреса /issues/:id/edit */
  readonly id = input.required<string>();
  protected readonly issue = signal<Issue | undefined>(undefined);

  /** Спрашивает unsavedChanges перед уходом. */
  hasChanges(): boolean {
    return false; // TODO
  }

  protected save(issue: Issue, draft: IssueDraft): void {
    // TODO
  }
}
