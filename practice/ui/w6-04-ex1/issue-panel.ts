import { Component, signal } from '@angular/core';
import { ISSUES, STATUSES, STATUS_LABELS, type Issue, type Status } from './issues';

@Component({
  selector: 'issue-panel',
  template: `
    <label>Поиск <input type="search" (input)="search($event)"></label>
    <label>Статус
      <select (change)="filter($event)">
        <option value="ALL">Все</option>
        @for (status of statuses; track status) {
          <option [value]="status">{{ labels[status] }}</option>
        }
      </select>
    </label>
    <ul>
      @for (issue of issues(); track issue.id) {
        <li [attr.data-id]="issue.id">{{ issue.title }} — {{ labels[issue.status] }}</li>
      }
    </ul>
  `,
})
export class IssuePanel {
  readonly statuses = STATUSES;
  readonly labels = STATUS_LABELS;

  // Исходное состояние.
  readonly issues = signal<readonly Issue[]>(ISSUES);
  readonly query = signal('');
  readonly status = signal<Status | 'ALL'>('ALL');

  // TODO: производное — visible, counts, summary.

  search(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.query.set(event.target.value);
  }

  filter(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const { value } = event.target;
    this.status.set(STATUSES.find(status => status === value) ?? 'ALL');
  }

  // TODO: advance(id) и reset().
}
