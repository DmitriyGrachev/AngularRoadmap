import { Component, signal } from '@angular/core';
import { ISSUES, STATUS_LABELS, type Issue } from './issues';

@Component({
  selector: 'issue-list',
  template: `
    <h2>Заявки</h2>
    @if (issues().length > 0) {
      <ul>
        @for (issue of issues(); track issue.id) {
          <li [attr.data-id]="issue.id">
            <button type="button" [attr.aria-pressed]="issue.id === selectedId()" (click)="choose(issue.id)">{{ issue.title }}</button>
            <span class="status">{{ labels[issue.status] }}</span>
          </li>
        }
      </ul>
    } @else {
      <p class="empty">Заявок нет</p>
    }
    <p class="selected">Выбрано: {{ selectedId() ?? 'ничего' }}</p>
    <button type="button" class="clear" [disabled]="selectedId() === null" (click)="selectedId.set(null)">Снять выбор</button>
  `,
})
export class IssueList {
  readonly labels = STATUS_LABELS;
  /** Что показываем. */
  readonly issues = signal<readonly Issue[]>(ISSUES);
  /** Какая заявка выбрана: её id или null. */
  readonly selectedId = signal<string | null>(null);

  choose(id: string): void {
    this.selectedId.set(this.selectedId() === id ? null : id);
  }
}
