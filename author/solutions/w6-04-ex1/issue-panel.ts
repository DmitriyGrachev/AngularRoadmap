import { Component, computed, signal } from '@angular/core';
import { ISSUES, NEXT_STATUS, STATUSES, STATUS_LABELS, type Issue, type Status } from './issues';

@Component({
  selector: 'issue-panel',
  template: `
    <label>Поиск <input type="search" [value]="query()" (input)="search($event)"></label>
    <label>Статус
      <select [value]="status()" (change)="filter($event)">
        <option value="ALL">Все</option>
        @for (status of statuses; track status) {
          <option [value]="status">{{ labels[status] }} ({{ counts()[status] }})</option>
        }
      </select>
    </label>
    <p class="summary">{{ summary() }}</p>
    <ul>
      @for (issue of visible(); track issue.id) {
        <li [attr.data-id]="issue.id">
          {{ issue.title }} — {{ labels[issue.status] }}
          <button type="button" (click)="advance(issue.id)">Дальше</button>
        </li>
      } @empty {
        <li class="empty">Ничего не найдено <button type="button" class="reset" (click)="reset()">Сбросить условия</button></li>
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

  // Производное.
  readonly visible = computed(() => {
    const query = this.query().trim().toLowerCase(), status = this.status();
    return this.issues().filter(issue => (status === 'ALL' || issue.status === status) && issue.title.toLowerCase().includes(query));
  });
  readonly counts = computed(() => {
    const counts: Record<Status, number> = { OPEN: 0, IN_PROGRESS: 0, DONE: 0 };
    for (const { status } of this.issues()) counts[status]++;
    return counts;
  });
  readonly summary = computed(() => `Показано ${this.visible().length} из ${this.issues().length}, открытых ${this.counts().OPEN}`);

  search(event: Event): void {
    if (event.target instanceof HTMLInputElement) this.query.set(event.target.value);
  }

  filter(event: Event): void {
    if (!(event.target instanceof HTMLSelectElement)) return;
    const { value } = event.target;
    this.status.set(STATUSES.find(status => status === value) ?? 'ALL');
  }

  advance(id: string): void {
    this.issues.update(issues => issues.map(issue => issue.id === id ? { ...issue, status: NEXT_STATUS[issue.status] } : issue));
  }

  reset(): void {
    this.query.set('');
    this.status.set('ALL');
  }
}
