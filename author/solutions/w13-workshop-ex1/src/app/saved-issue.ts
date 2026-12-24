import { Component, computed, inject, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { IssueRow } from './issue-row';
import { IssueService } from './issue.service';
import { toLoadState } from './load-state';

/** Одна избранная заявка. Загружает себя сама, поэтому чужой отказ её не касается. */
@Component({
  selector: 'app-saved-issue',
  imports: [IssueRow],
  template: `
    @let current = state();
    @if (current.kind === 'loading') {
      <p class="notice loading">{{ id() }} загружается…</p>
    } @else if (current.kind === 'failed') {
      <p class="notice failed">{{ id() }} не загрузилась. {{ current.message }} <button type="button" class="secondary retry" (click)="attempt.set(attempt() + 1)">Повторить</button></p>
    } @else if (current.value) {
      <app-issue-row [issue]="current.value" />
    } @else {
      <p class="notice gone">Заявки {{ id() }} больше нет.</p>
    }
  `,
})
export class SavedIssue {
  readonly id = input.required<string>();
  private readonly service = inject(IssueService);

  protected readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => toLoadState(this.service.get(id))),
    ),
    { initialValue: { kind: 'loading' as const } },
  );
}
