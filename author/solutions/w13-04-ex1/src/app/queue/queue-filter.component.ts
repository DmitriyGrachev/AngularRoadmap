import { Component, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { debounceTime, Subject } from 'rxjs';
import { IssueStatus, QueueQuery } from '../core/models';
import { StatusNamePipe } from '../shared/status-name.pipe';

@Component({
  selector: 'queue-filter',
  imports: [FormsModule, StatusNamePipe],
  templateUrl: './queue-filter.component.html',
})
export class QueueFilterComponent {
  readonly query = input.required<QueueQuery>();
  readonly changed = output<Partial<QueueQuery>>();

  protected readonly statuses: IssueStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
  protected readonly typed$ = new Subject<string>();

  constructor() {
    this.typed$.pipe(debounceTime(300), takeUntilDestroyed()).subscribe(q => this.changed.emit({ q }));
  }
}
