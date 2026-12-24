import { Component, computed, signal } from '@angular/core';
import { type Issue, ISSUES, type IssueStatus, STATUS_LABELS, STATUSES } from './issues';

/** Доска заявок. Разметка — классами Bootstrap, своих стилей у компонента нет. */
@Component({
  selector: 'issue-board',
  templateUrl: './board.html',
})
export class IssueBoard {
  protected readonly statuses = STATUSES;
  protected readonly labels = STATUS_LABELS;

  private readonly issues = signal(ISSUES);
  private readonly status = signal<IssueStatus | null>(null);
  protected readonly shown = computed(() => this.issues().filter(issue => this.status() === null || issue.status === this.status()));

  protected choose(value: string): void {
    this.status.set(STATUSES.find(status => status === value) ?? null);
  }

  /** Спрашивает новый статус и меняет его, если человек не передумал. */
  protected ask(issue: Issue): void {
    void issue; // Откройте StatusDialog через NgbModal.
  }

  private change(id: string, status: IssueStatus): void {
    this.issues.update(issues => issues.map(issue => issue.id === id ? { ...issue, status } : issue));
  }
}
