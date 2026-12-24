import { Component, inject } from '@angular/core';
import { IssueService } from './issue.service';
import { PRIORITY_LABELS, STATUS_LABELS } from './models';

@Component({
  selector: 'app-issues-list',
  templateUrl: './issues-list.html',
})
export class IssuesList {
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly service = inject(IssueService);
  // TODO: status, priority, q и sort приходят из адреса
}
