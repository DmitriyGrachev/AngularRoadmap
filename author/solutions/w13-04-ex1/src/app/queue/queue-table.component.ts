import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { Issue } from '../core/models';
import { AgePipe } from '../shared/age.pipe';
import { StatusBadgeComponent } from '../shared/status-badge.component';

@Component({
  selector: 'queue-table',
  imports: [AgePipe, StatusBadgeComponent],
  templateUrl: './queue-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QueueTableComponent {
  readonly issues = input.required<Issue[]>();
  readonly take = output<string>();
  readonly release = output<string>();
}
