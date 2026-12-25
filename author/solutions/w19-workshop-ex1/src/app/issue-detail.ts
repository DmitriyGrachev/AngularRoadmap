import { DatePipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { finalize, switchMap } from 'rxjs';
import { type Failure, failureOf } from './failure';
import { IssueAutosave } from './issue-autosave';
import { IssueComments } from './issue-comments';
import { IssueSteps } from './issue-steps';
import { IssueService } from './issue.service';
import { PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './models';
import { Questions } from './questions';
import { SaveMark } from './save-mark';
import { Session } from './session';
import { Star } from './star';

@Component({
  selector: 'app-issue-detail',
  imports: [DatePipe, IssueComments, IssueSteps, RouterLink, SaveMark, Star],
  templateUrl: './issue-detail.html',
})
export class IssueDetail {
  /** Из адреса: /issues/ISS-001. */
  readonly id = input.required<string>();

  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly autosave = inject(IssueAutosave);
  protected readonly session = inject(Session);
  private readonly service = inject(IssueService);
  private readonly questions = inject(Questions);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => this.service.issue(id)),
    ),
    { initialValue: { kind: 'loading' as const } },
  );
  protected readonly issue = computed(() => {
    const state = this.state(), issue = 'value' in state ? state.value : null;
    return issue && this.autosave.seen(issue);
  });

  protected readonly removing = signal(false);
  protected readonly failure = signal<Failure | null>(null);

  protected remove(id: string): void {
    if (this.removing() || !this.questions.remove(id)) return;
    this.removing.set(true);
    this.failure.set(null);
    this.service.remove(id).pipe(finalize(() => this.removing.set(false))).subscribe({
      // Человек мог уже уйти на другую страницу: возвращать его в список незачем.
      next: () => { if (!this.destroyRef.destroyed) void this.router.navigate(['/issues'], { replaceUrl: true, queryParamsHandling: 'preserve' }); },
      error: (error: unknown) => this.failure.set(failureOf(error)),
    });
  }
}
