import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { explain } from './explain';
import { IssueService } from './issue.service';
import { toLoadState } from './load-state';
import { type Issue, type IssueStatus, PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './models';
import { Star } from './star';

@Component({
  selector: 'app-issue-detail',
  imports: [DatePipe, RouterLink, Star],
  templateUrl: './issue-detail.html',
})
export class IssueDetail {
  /** Из адреса: /issues/ISS-001. */
  readonly id = input.required<string>();

  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  private readonly service = inject(IssueService);

  protected readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => toLoadState(this.service.get(id))),
    ),
    { initialValue: { kind: 'loading' as const } },
  );
  /** Заявка из ответа. После смены статуса сюда кладут то, что вернул сервер. */
  protected readonly issue = linkedSignal(() => { const state = this.state(); return state.kind === 'ready' ? state.value : null; });

  protected readonly saving = signal(false);
  protected readonly problem = signal('');

  /** Запись не отменяем при уходе со страницы: сервер мог уже начать её выполнять. */
  protected changeStatus(issue: Issue, status: IssueStatus): void {
    this.saving.set(true);
    this.problem.set('');
    this.service.update(issue.id, { status }).pipe(finalize(() => this.saving.set(false))).subscribe({
      next: saved => { if (saved.id === this.id()) this.issue.set(saved); },
      error: (error: unknown) => this.problem.set(explain(error)),
    });
  }
}
