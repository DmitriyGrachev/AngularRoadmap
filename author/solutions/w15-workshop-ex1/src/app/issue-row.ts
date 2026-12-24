import { DatePipe } from '@angular/common';
import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { type Issue, PRIORITY_LABELS, STATUS_LABELS } from './models';

/** Строка заявки: ссылка на её страницу. Одна и та же в списке и в избранном. */
@Component({
  selector: 'app-issue-row',
  imports: [DatePipe, RouterLink],
  styles: ':host { display: block; }',
  template: `
    <a class="issue-row" [routerLink]="['/issues', issue().id]" queryParamsHandling="preserve">
      <span class="issue-id">{{ issue().id }}</span>
      <span class="issue-title">{{ issue().title }}</span>
      <span class="status">{{ statusLabels[issue().status] }}</span>
      <span class="priority">{{ issue().createdAt | date: 'd MMM' }} · {{ priorityLabels[issue().priority] }}</span>
    </a>
  `,
})
export class IssueRow {
  readonly issue = input.required<Issue>();
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
}
