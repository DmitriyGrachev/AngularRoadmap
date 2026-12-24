import { Component, signal } from '@angular/core';
import { ISSUES, type Issue } from './issues';

/** Владелец данных: отбирает, раскладывает по колонкам, решает о переносе. */
@Component({
  selector: 'issue-board',
  template: `<p>Заявок: {{ issues().length }}</p>`,
})
export class IssueBoard {
  readonly issues = signal<readonly Issue[]>(ISSUES);
}
