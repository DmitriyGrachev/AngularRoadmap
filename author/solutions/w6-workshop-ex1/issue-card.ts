import { Component, computed, input, output } from '@angular/core';
import { PRIORITY_LABELS, STATUSES, STATUS_LABELS, type Issue, type Move, type Status } from './issues';

@Component({
  selector: 'issue-card',
  template: `
    <h3>{{ issue().title }}</h3>
    <p>{{ issue().id }} · <span [class]="'priority-' + issue().priority.toLowerCase()">{{ priorities[issue().priority] }}</span></p>
    @if (previous(); as status) {
      <button type="button" class="back" [disabled]="full().includes(status)" (click)="moveRequested.emit({ id: issue().id, status })">← {{ statuses[status] }}</button>
    }
    @if (next(); as status) {
      <button type="button" class="forward" [disabled]="full().includes(status)" (click)="moveRequested.emit({ id: issue().id, status })">{{ statuses[status] }} →</button>
    }
  `,
})
export class IssueCard {
  readonly issue = input.required<Issue>();
  /** Колонки, в которых нет места. */
  readonly full = input<readonly Status[]>([]);
  readonly moveRequested = output<Move>();

  readonly priorities = PRIORITY_LABELS;
  readonly statuses = STATUS_LABELS;
  private readonly place = computed(() => STATUSES.indexOf(this.issue().status));
  readonly previous = computed(() => STATUSES[this.place() - 1]);
  readonly next = computed(() => STATUSES[this.place() + 1]);
}
