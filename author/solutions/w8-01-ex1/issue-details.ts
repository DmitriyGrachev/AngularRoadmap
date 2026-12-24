import { Component, inject } from '@angular/core';
import { IssueStore } from './issue-store';
import { STATUS_LABELS, STATUSES } from './issues';

@Component({
  selector: 'issue-details',
  template: `
    @if (store.selected(); as current) {
      <h2>{{ current.title }}</h2>
      <p class="status">{{ labels[current.status] }}</p>
      @for (status of statuses; track status) {
        <button type="button" [disabled]="status === current.status" (click)="store.changeStatus(current.id, status)">{{ labels[status] }}</button>
      }
    } @else {
      <p class="empty">Выберите заявку</p>
    }
  `,
})
export class IssueDetails {
  protected readonly labels = STATUS_LABELS;
  protected readonly statuses = STATUSES;
  protected readonly store = inject(IssueStore);
}
