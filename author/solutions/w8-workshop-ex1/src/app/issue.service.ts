import { computed, Injectable, signal } from '@angular/core';
import { ISSUES } from './issues-data';
import type { Issue, IssueStatus } from './models';

/** Заявки приложения. Все страницы получают их отсюда. */
@Injectable({ providedIn: 'root' })
export class IssueService {
  private readonly list = signal<readonly Issue[]>(ISSUES);
  readonly issues = this.list.asReadonly();
  readonly openCount = computed(() => this.list().filter(issue => issue.status === 'OPEN').length);

  /** Прочитанная внутри computed, обновится вместе со списком. */
  find(id: string): Issue | undefined {
    return this.list().find(issue => issue.id === id);
  }

  changeStatus(id: string, status: IssueStatus): void {
    this.list.update(list => list.map(issue => issue.id === id ? { ...issue, status } : issue));
  }
}
