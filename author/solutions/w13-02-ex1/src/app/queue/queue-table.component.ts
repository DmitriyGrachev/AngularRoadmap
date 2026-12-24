import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { Issue } from '../core/models';

@Component({
  selector: 'queue-table',
  standalone: false,
  templateUrl: './queue-table.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QueueTableComponent {
  @Input() issues: Issue[] = [];
  @Output() take = new EventEmitter<string>();
  @Output() release = new EventEmitter<string>();

  trackById(index: number, issue: Issue): string {
    return issue.id;
  }
}
