import { Component, signal } from '@angular/core';
import { ISSUES, STATUS_LABELS, STATUSES, type Status } from './issues';

// Сейчас у деталей своя копия первой заявки, и никто не узнаёт об изменениях.
@Component({
  selector: 'issue-details',
  template: `
    @if (issue(); as current) {
      <h2>{{ current.title }}</h2>
      <p class="status">{{ labels[current.status] }}</p>
      @for (status of statuses; track status) {
        <button type="button" [disabled]="status === current.status" (click)="change(status)">{{ labels[status] }}</button>
      }
    } @else {
      <p class="empty">Выберите заявку</p>
    }
  `,
})
export class IssueDetails {
  protected readonly labels = STATUS_LABELS;
  protected readonly statuses = STATUSES;
  protected readonly issue = signal(ISSUES[0]);

  protected change(status: Status): void {
    this.issue.update(issue => ({ ...issue, status }));
  }
}
