import { Component, signal } from '@angular/core';
import { ISSUES, type Issue, type StatusRequest } from './issues';

@Component({
  selector: 'issue-list',
  template: `
    <ul>
      @for (issue of issues(); track issue.id) {
        <li>{{ issue.title }}</li>
      }
    </ul>
  `,
})
export class IssueList {
  readonly issues = signal<readonly Issue[]>(ISSUES);
  /** Заявка, которую сейчас сохраняют. */
  readonly savingId = signal<string | null>(null);

  // TODO: замените заявку с request.id копией с новым статусом.
  changeStatus(request: StatusRequest): void {}
}
