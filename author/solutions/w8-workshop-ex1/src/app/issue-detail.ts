import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IssueService } from './issue.service';
import { PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './models';

@Component({
  selector: 'app-issue-detail',
  imports: [DatePipe, RouterLink],
  templateUrl: './issue-detail.html',
})
export class IssueDetail {
  /** Из адреса: /issues/ISS-001. */
  readonly id = input.required<string>();

  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly service = inject(IssueService);

  protected readonly issue = computed(() => this.service.find(this.id()));
}
