import { Component, input, output } from '@angular/core';
import { PRIORITY_LABELS, type ListState } from './issues';

@Component({
  selector: 'issue-table',
  template: `<!-- TODO: загрузка, ошибка, таблица, пустая таблица -->`,
})
export class IssueTable {
  readonly state = input.required<ListState>();
  readonly query = input('');
  readonly retry = output<void>();

  readonly priorities = PRIORITY_LABELS;
}
