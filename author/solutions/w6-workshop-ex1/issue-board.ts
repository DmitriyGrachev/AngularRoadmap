import { Component, computed, signal } from '@angular/core';
import { BoardColumn } from './board-column';
import { BoardToolbar } from './board-toolbar';
import { ISSUES, STATUSES, STATUS_LABELS, WIP_LIMIT, type Issue, type Move, type Priority, type Status } from './issues';

@Component({
  selector: 'issue-board',
  imports: [BoardColumn, BoardToolbar],
  template: `
    <board-toolbar [(query)]="query" [(priority)]="priority" [found]="visible().length" />
    <div class="columns">
      @for (column of columns(); track column.status) {
        <board-column [status]="column.status" [issues]="column.issues" [total]="column.total" [limit]="column.limit"
                      [full]="full()" (moveRequested)="move($event)" />
      }
    </div>
    <p class="message" role="status">{{ message() }}</p>
  `,
})
export class IssueBoard {
  readonly issues = signal<readonly Issue[]>(ISSUES);
  readonly query = signal('');
  readonly priority = signal<Priority | 'ALL'>('ALL');
  readonly message = signal('');

  readonly visible = computed(() => {
    const query = this.query().trim().toLowerCase(), priority = this.priority();
    return this.issues().filter(issue => (priority === 'ALL' || issue.priority === priority) && issue.title.toLowerCase().includes(query));
  });
  readonly columns = computed(() => STATUSES.map(status => ({
    status,
    issues: this.visible().filter(issue => issue.status === status),
    total: this.count(status),
    limit: status === 'IN_PROGRESS' ? WIP_LIMIT : null,
  })));
  readonly full = computed<readonly Status[]>(() => this.count('IN_PROGRESS') >= WIP_LIMIT ? ['IN_PROGRESS'] : []);

  move({ id, status }: Move): void {
    const issue = this.issues().find(item => item.id === id);
    if (!issue || issue.status === status) return;
    if (this.full().includes(status)) {
      this.message.set(`Колонка «${STATUS_LABELS[status]}» заполнена: сначала закройте заявку`);
      return;
    }
    this.issues.update(issues => issues.map(item => item.id === id ? { ...item, status } : item));
    this.message.set(`${id} → ${STATUS_LABELS[status]}`);
  }

  private count(status: Status): number {
    return this.issues().filter(issue => issue.status === status).length;
  }
}
