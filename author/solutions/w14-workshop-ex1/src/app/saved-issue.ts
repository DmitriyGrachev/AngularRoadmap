import { Component, input, output } from '@angular/core';
import { IssueRow } from './issue-row';
import type { SavedState } from './saved-issues';

/** Одна избранная заявка. Только показывает: загружает SavedIssues. */
@Component({
  selector: 'app-saved-issue',
  imports: [IssueRow],
  template: `
    @let current = state();
    @if (current.kind === 'waiting') {
      <p class="notice waiting">{{ id() }} ждёт очереди</p>
    } @else if (current.kind === 'loading') {
      <p class="notice loading">{{ id() }} загружается…</p>
    } @else if (current.kind === 'failed') {
      <p class="notice failed">
        {{ id() }} не загрузилась. {{ current.message }}
        @if (current.canRetry) { <button type="button" class="secondary retry" [attr.aria-label]="'Повторить: ' + id()" (click)="retry.emit()">Повторить</button> }
      </p>
    } @else if (current.value) {
      <app-issue-row [issue]="current.value" />
    } @else {
      <p class="notice gone">Заявки {{ id() }} больше нет.</p>
    }
  `,
})
export class SavedIssue {
  readonly id = input.required<string>();
  readonly state = input.required<SavedState>();
  readonly retry = output<void>();
}
