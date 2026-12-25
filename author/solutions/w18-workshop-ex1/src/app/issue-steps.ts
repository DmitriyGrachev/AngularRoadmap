import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';
import { formatDuration } from './duration';
import { IssueService } from './issue.service';
import { SaveMark } from './save-mark';
import { StepMarks } from './step-marks';
import { progressOf } from './steps';

/** Шаги на странице заявки. Загрузка своя: не пришли шаги — заявка всё равно на месте. */
@Component({
  selector: 'app-issue-steps',
  imports: [RouterLink, SaveMark],
  templateUrl: './issue-steps.html',
})
export class IssueSteps {
  readonly id = input.required<string>();
  protected readonly marks = inject(StepMarks);
  private readonly service = inject(IssueService);
  protected readonly formatDuration = formatDuration;

  protected readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => this.service.steps(id)),
    ),
    { initialValue: { kind: 'loading' as const } },
  );
  /** null — показать пока нечего. */
  protected readonly steps = computed(() => {
    const state = this.state();
    return 'value' in state ? this.marks.seen(this.id(), state.value?.items ?? []) : null;
  });
  protected readonly progress = computed(() => progressOf(this.steps() ?? []));
}
