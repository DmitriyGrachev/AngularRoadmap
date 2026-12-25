import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { IssueAutosave } from './issue-autosave';
import { IssueSteps } from './issue-steps';
import { IssueService } from './issue.service';
import { PRIORITY_LABELS, STATUS_LABELS, STATUSES } from './models';
import { SaveMark } from './save-mark';
import { Star } from './star';

@Component({
  selector: 'app-issue-detail',
  imports: [DatePipe, IssueSteps, RouterLink, SaveMark, Star],
  templateUrl: './issue-detail.html',
})
export class IssueDetail {
  /** Из адреса: /issues/ISS-001. */
  readonly id = input.required<string>();

  protected readonly statuses = STATUSES;
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly autosave = inject(IssueAutosave);
  private readonly service = inject(IssueService);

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
}
