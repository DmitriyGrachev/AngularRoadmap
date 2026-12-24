import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ISSUES, type Issue } from './issues';

/** Экран: вкладки «Открытые» и «Все», таблица, действия над строкой. */
@Component({
  selector: 'issue-screen',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<p>Заявок: {{ issues().length }}</p>`,
})
export class IssueScreen {
  readonly issues = signal<readonly Issue[]>(ISSUES);
}
