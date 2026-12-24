import { Component, input, output } from '@angular/core';
import { PRIORITY_LABELS, type ListState } from './issues';

@Component({
  selector: 'issue-table',
  template: `
    @let current = state();
    @switch (current.kind) {
      @case ('loading') {
        <p role="status">Загружаем…</p>
      }
      @case ('failed') {
        <p role="alert">{{ current.message }}</p>
        <button type="button" class="retry" (click)="retry.emit()">Повторить</button>
      }
      @case ('ready') {
        <table>
          <thead><tr><th>№</th><th>Тема</th><th>Срочность</th><th>Исполнитель</th><th>Готовность</th></tr></thead>
          <tbody>
            @for (issue of current.issues; track issue.id) {
              <tr [class.overdue]="issue.overdue" [class.done]="issue.progress === 100">
                <td>{{ $index + 1 }}</td>
                <td>{{ issue.title }}</td>
                <td [class]="'priority-' + issue.priority.toLowerCase()">{{ priorities[issue.priority] }}</td>
                <td>{{ issue.assignee?.name ?? 'не назначен' }}</td>
                <td><div class="bar"><span [style.width.%]="issue.progress"></span></div></td>
              </tr>
            } @empty {
              <tr><td class="empty" colspan="5">По запросу «{{ query() }}» ничего не найдено</td></tr>
            }
          </tbody>
        </table>
      }
    }
  `,
})
export class IssueTable {
  readonly state = input.required<ListState>();
  readonly query = input('');
  readonly retry = output<void>();

  readonly priorities = PRIORITY_LABELS;
}
