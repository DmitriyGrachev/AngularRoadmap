import { Component, Input, OnChanges } from '@angular/core';
import { IssueStatus } from '../core/models';

@Component({
  selector: 'status-badge',
  standalone: false,
  template: `<span class="badge" [ngClass]="cssClass">{{ status | statusName }}</span>`,
})
export class StatusBadgeComponent implements OnChanges {
  @Input({ required: true }) status!: IssueStatus;
  cssClass = '';

  ngOnChanges(): void {
    this.cssClass = 'badge-' + this.status.toLowerCase();
  }
}
