import { Component, computed, inject, signal } from '@angular/core';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { type Issue, ISSUES, type IssueStatus, STATUS_LABELS, STATUSES } from './issues';
import { StatusDialog } from './status-dialog';

/** Доска заявок. Разметка — классами Bootstrap, своих стилей у компонента нет. */
@Component({
  selector: 'issue-board',
  templateUrl: './board.html',
})
export class IssueBoard {
  protected readonly statuses = STATUSES;
  protected readonly labels = STATUS_LABELS;
  protected readonly colors: Record<IssueStatus, string> = { OPEN: 'text-bg-primary', IN_PROGRESS: 'text-bg-warning', DONE: 'text-bg-secondary' };

  private readonly modal = inject(NgbModal);
  private readonly issues = signal(ISSUES);
  private readonly status = signal<IssueStatus | null>(null);
  protected readonly shown = computed(() => this.issues().filter(issue => this.status() === null || issue.status === this.status()));

  protected choose(value: string): void {
    this.status.set(STATUSES.find(status => status === value) ?? null);
  }

  /** Спрашивает новый статус и меняет его, если человек не передумал. */
  protected async ask(issue: Issue): Promise<void> {
    const ref = this.modal.open(StatusDialog, { ariaLabelledBy: 'status-title' });
    // Библиотека отдаёт any. Явные типы возвращают проверку компилятору.
    const dialog: StatusDialog = ref.componentInstance;
    dialog.show(issue);
    // Отказ от выбора — отклонённый Promise, а не ошибка программы.
    const status: IssueStatus | undefined = await ref.result.catch(() => undefined);
    if (status) this.change(issue.id, status);
  }

  private change(id: string, status: IssueStatus): void {
    this.issues.update(issues => issues.map(issue => issue.id === id ? { ...issue, status } : issue));
  }
}
