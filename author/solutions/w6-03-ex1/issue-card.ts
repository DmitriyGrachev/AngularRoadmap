import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { ACTION_LABELS, NEXT_STATUS, STATUS_LABELS, type Issue, type StatusRequest } from './issues';

@Component({
  selector: 'issue-card',
  imports: [DatePipe],
  template: `
    <h3>{{ issue().title }}</h3>
    <p>
      <span class="status">{{ labels[issue().status] }}</span>,
      создана <time [attr.datetime]="issue().createdAt">{{ issue().createdAt | date: 'dd.MM.yyyy HH:mm' : 'UTC' }}</time>
    </p>
    <button type="button" [disabled]="busy()" (click)="request()">{{ actions[issue().status] }}</button>
  `,
})
export class IssueCard {
  readonly issue = input.required<Issue>();
  readonly busy = input(false);
  readonly statusRequested = output<StatusRequest>();

  readonly labels = STATUS_LABELS;
  readonly actions = ACTION_LABELS;

  request(): void {
    const { id, status } = this.issue();
    this.statusRequested.emit({ id, status: NEXT_STATUS[status] });
  }
}
