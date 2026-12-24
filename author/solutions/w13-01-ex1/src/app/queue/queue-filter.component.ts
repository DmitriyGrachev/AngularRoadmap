import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { debounceTime, Subject, takeUntil } from 'rxjs';
import { BaseComponent } from '../core/base.component';
import { IssueStatus, QueueQuery } from '../core/models';

@Component({
  selector: 'queue-filter',
  standalone: false,
  templateUrl: './queue-filter.component.html',
})
export class QueueFilterComponent extends BaseComponent implements OnInit {
  @Input({ required: true }) query!: QueueQuery;
  @Output() changed = new EventEmitter<Partial<QueueQuery>>();

  readonly statuses: IssueStatus[] = ['OPEN', 'IN_PROGRESS', 'DONE'];
  readonly typed$ = new Subject<string>();

  ngOnInit(): void {
    this.typed$.pipe(debounceTime(300), takeUntil(this.destroy$)).subscribe(q => this.changed.emit({ q }));
  }
}
