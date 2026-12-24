import { computed, Injectable, signal } from '@angular/core';
import { ISSUES, type Issue, type Status } from './issues';

/** Заявки и выбранная заявка: единственный владелец на всё приложение. */
@Injectable({ providedIn: 'root' })
export class IssueStore {
  private readonly list = signal<readonly Issue[]>(ISSUES);
  private readonly chosen = signal<string | null>(null);

  readonly issues = this.list.asReadonly();
  readonly selectedId = this.chosen.asReadonly();
  readonly selected = computed(() => this.list().find(issue => issue.id === this.chosen()));
  readonly openCount = computed(() => this.list().filter(issue => issue.status === 'OPEN').length);

  select(id: string): void {
    this.chosen.set(id);
  }

  changeStatus(id: string, status: Status): void {
    this.list.update(list => list.map(issue => issue.id === id ? { ...issue, status } : issue));
  }
}
