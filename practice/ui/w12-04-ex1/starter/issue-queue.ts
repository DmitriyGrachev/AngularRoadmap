import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Issues } from './issues';
import { type Issue, STATUS_LABELS } from './models';

/** Очередь с действиями над строкой: закрыть и удалить. */
@Component({
  selector: 'issue-queue',
  templateUrl: './issue-queue.html',
})
export class IssueQueue {
  private readonly api = inject(Issues);
  protected readonly labels = STATUS_LABELS;
  protected readonly issues = signal<readonly Issue[]>([]);

  constructor() {
    this.api.first(8).pipe(takeUntilDestroyed()).subscribe(issues => this.issues.set(issues));
  }
}
