import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { type Column, DataTable } from './data-table';
import { ISSUES, type Issue } from './issues';
import { CellFor, Tab } from './markers';
import { MenuButton, type MenuItem } from './menu-button';
import { TabGroup } from './tab-group';

/** Экран: вкладки «Открытые» и «Все», таблица, действия над строкой. */
@Component({
  selector: 'issue-screen',
  imports: [CellFor, DataTable, MenuButton, NgTemplateOutlet, Tab, TabGroup],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <tab-group label="Списки заявок">
      <ng-template [tab]="'Открытые · ' + open().length"><ng-container *ngTemplateOutlet="table; context: { $implicit: open() }" /></ng-template>
      <ng-template [tab]="'Все · ' + issues().length"><ng-container *ngTemplateOutlet="table; context: { $implicit: issues() }" /></ng-template>
    </tab-group>
    <ng-template #table let-rows>
      <data-table [rows]="rows" [columns]="columns">
        <ng-template cellFor="actions" let-issue>
          <menu-button label="Действия" [items]="issue.open ? openActions : closedActions" (picked)="run(issue, $event)" />
        </ng-template>
      </data-table>
    </ng-template>
    <p class="message" role="status">{{ message() }}</p>
  `,
})
export class IssueScreen {
  readonly issues = signal<readonly Issue[]>(ISSUES);
  readonly message = signal('');
  protected readonly open = computed(() => this.issues().filter(issue => issue.open));

  protected readonly columns: readonly Column<Issue>[] = [
    { key: 'title', title: 'Тема', value: issue => issue.title },
    { key: 'status', title: 'Статус', value: issue => issue.open ? 'открыта' : 'закрыта' },
    { key: 'hours', title: 'Часы', value: issue => issue.hours },
    { key: 'actions', title: 'Действия' },
  ];
  protected readonly openActions: readonly MenuItem[] = [{ id: 'toggle', title: 'Закрыть' }, { id: 'remove', title: 'Удалить', disabled: true }];
  protected readonly closedActions: readonly MenuItem[] = [{ id: 'toggle', title: 'Открыть заново' }, { id: 'remove', title: 'Удалить' }];

  protected run(issue: Issue, action: string): void {
    if (action === 'toggle') {
      this.issues.update(issues => issues.map(item => item.id === issue.id ? { ...item, open: !item.open } : item));
      this.message.set(`${issue.id} ${issue.open ? 'закрыта' : 'открыта заново'}`);
    }
    if (action === 'remove') {
      this.issues.update(issues => issues.filter(item => item.id !== issue.id));
      this.message.set(`${issue.id} удалена`);
    }
  }
}
