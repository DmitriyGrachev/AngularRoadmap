import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Issues } from './issues';
import { type Issue, STATUS_LABELS, STATUSES } from './models';

/** Доска: заявку переносят в другую колонку мышью или с клавиатуры. */
@Component({
  selector: 'issue-board',
  templateUrl: './issue-board.html',
})
export class IssueBoard {
  private readonly api = inject(Issues);

  protected readonly labels = STATUS_LABELS;
  protected readonly issues = signal<readonly Issue[]>([]);
  /** Три колонки — три взгляда на один список. */
  protected readonly columns = computed(() =>
    STATUSES.map(status => ({ status, issues: this.issues().filter(issue => issue.status === status) })));

  constructor() {
    this.api.first(10).pipe(takeUntilDestroyed()).subscribe(issues => this.issues.set(issues));
  }
}
