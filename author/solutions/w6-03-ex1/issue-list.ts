import { Component, signal } from '@angular/core';
import { IssueCard } from './issue-card';
import { ISSUES, type Issue, type StatusRequest } from './issues';

@Component({
  selector: 'issue-list',
  imports: [IssueCard],
  template: `
    <ul>
      @for (issue of issues(); track issue.id) {
        <li><issue-card [issue]="issue" [busy]="savingId() === issue.id" (statusRequested)="changeStatus($event)" /></li>
      }
    </ul>
  `,
})
export class IssueList {
  readonly issues = signal<readonly Issue[]>(ISSUES);
  /** Заявка, которую сейчас сохраняют. */
  readonly savingId = signal<string | null>(null);

  changeStatus({ id, status }: StatusRequest): void {
    this.issues.set(this.issues().map(issue => issue.id === id ? { ...issue, status } : issue));
  }
}
