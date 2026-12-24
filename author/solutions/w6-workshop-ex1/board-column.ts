import { Component, computed, input, output } from '@angular/core';
import { IssueCard } from './issue-card';
import { STATUS_LABELS, type Issue, type Move, type Status } from './issues';

@Component({
  selector: 'board-column',
  imports: [IssueCard],
  template: `
    <h2>{{ labels[status()] }} · {{ issues().length }}</h2>
    @if (limit(); as max) {
      <p class="limit" [class.full]="isFull()">Занято {{ total() }} из {{ max }}</p>
    }
    @for (issue of issues(); track issue.id) {
      <issue-card [issue]="issue" [full]="full()" (moveRequested)="moveRequested.emit($event)" />
    } @empty {
      <p class="empty">Пусто</p>
    }
  `,
})
export class BoardColumn {
  readonly status = input.required<Status>();
  /** Заявки колонки, прошедшие отбор. */
  readonly issues = input.required<readonly Issue[]>();
  /** Сколько заявок в колонке без отбора. */
  readonly total = input(0);
  readonly limit = input<number | null>(null);
  readonly full = input<readonly Status[]>([]);
  readonly moveRequested = output<Move>();

  readonly labels = STATUS_LABELS;
  readonly isFull = computed(() => this.full().includes(this.status()));
}
