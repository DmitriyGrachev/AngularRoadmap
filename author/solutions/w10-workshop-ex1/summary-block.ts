import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { switchMap } from 'rxjs';
import { toLoadState } from './parts/load-state';

interface Summary { OPEN: number; IN_PROGRESS: number; DONE: number }

/** Сколько заявок в каждом статусе. Свои загрузка, отказ и повтор. */
@Component({
  selector: 'summary-block',
  template: `
    <h2>Заявки</h2>
    @let current = state();
    @switch (current.kind) {
      @case ('loading') { <p class="loading">Считаем заявки…</p> }
      @case ('failed') { <p class="failed" role="alert">{{ current.message }} <button type="button" class="retry" (click)="retry()">Повторить</button></p> }
      @case ('ready') {
        <ul class="numbers">
          <li>Открыто: {{ current.value.OPEN }}</li>
          <li>В работе: {{ current.value.IN_PROGRESS }}</li>
          <li>Выполнено: {{ current.value.DONE }}</li>
        </ul>
      }
    }
  `,
})
export class SummaryBlock {
  private readonly http = inject(HttpClient);
  private readonly attempt = signal(0);
  protected readonly state = toSignal(
    toObservable(this.attempt).pipe(switchMap(() => toLoadState(this.http.get<Summary>('/api/summary')))),
    { initialValue: { kind: 'loading' as const } },
  );

  protected retry(): void {
    this.attempt.update(attempt => attempt + 1);
  }
}
