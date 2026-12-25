import { Component, inject, signal } from '@angular/core';
import type { NewIssue } from './issue';
import { IssueApi } from './issue-api';
import { IssueForm } from './issue-form';

@Component({
  selector: 'new-issue',
  imports: [IssueForm],
  template: `
    <issue-form [saving]="saving()" (submitted)="create($event)" />
    <p class="state" role="status">{{ state() }}</p>
    <!-- TODO: .failed с текстом отказа и .code с номером обращения -->
  `,
})
export class NewIssuePage {
  private readonly api = inject(IssueApi);
  protected readonly saving = signal(false);
  protected readonly state = signal('');

  protected create(draft: NewIssue): void {
    // TODO: запрос с ключом, «Создаём…», «Создана заявка ISS-033.», отказы
  }
}
