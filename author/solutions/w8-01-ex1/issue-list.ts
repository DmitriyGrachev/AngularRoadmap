import { Component, inject } from '@angular/core';
import { IssueStore } from './issue-store';
import { STATUS_LABELS } from './issues';

@Component({
  selector: 'issue-list',
  template: `
    <ul>
      @for (issue of store.issues(); track issue.id) {
        <li><button type="button" [attr.aria-pressed]="issue.id === store.selectedId()" (click)="store.select(issue.id)">{{ issue.title }} · {{ labels[issue.status] }}</button></li>
      }
    </ul>
  `,
})
export class IssueList {
  protected readonly labels = STATUS_LABELS;
  protected readonly store = inject(IssueStore);
}
