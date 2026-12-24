import { Component, signal } from '@angular/core';
import { ISSUES, type Issue } from './issues';

@Component({
  selector: 'issue-list',
  template: `
    <h2>Заявки</h2>
    <!-- TODO: список, пустое состояние, выбранная заявка и кнопка «Снять выбор» -->
  `,
})
export class IssueList {
  /** Что показываем. */
  readonly issues = signal<readonly Issue[]>(ISSUES);
  /** Какая заявка выбрана: её id или null. */
  readonly selectedId = signal<string | null>(null);

  // TODO: choose(id) — выбрать, при повторном нажатии снять выбор.
}
