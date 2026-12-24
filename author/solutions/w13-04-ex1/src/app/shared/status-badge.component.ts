import { Component, computed, input } from '@angular/core';
import { IssueStatus } from '../core/models';
import { StatusNamePipe } from './status-name.pipe';

@Component({
  selector: 'status-badge',
  imports: [StatusNamePipe],
  template: `<span class="badge" [class]="cssClass()">{{ status() | statusName }}</span>`,
})
export class StatusBadgeComponent {
  readonly status = input.required<IssueStatus>();
  protected readonly cssClass = computed(() => 'badge-' + this.status().toLowerCase());
}
