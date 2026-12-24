import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { startWith, Subject, switchMap } from 'rxjs';
import { IssueApi } from './issue-api';
import { toLoadState } from './load-state';

@Component({
  selector: 'issues-page',
  template: `
    <h2>Очередь</h2>
    <button type="button" class="refresh" (click)="reload$.next()">Обновить</button>

    @let current = state();
    @switch (current.kind) {
      @case ('loading') { <p class="loading" role="status">Загружаем заявки…</p> }
      @case ('failed') {
        <p class="failed" role="alert">{{ current.message }}</p>
        <button type="button" class="retry" (click)="reload$.next()">Повторить</button>
      }
      @case ('ready') {
        <ul>
          @for (issue of current.value.items; track issue.id) { <li class="issue">{{ issue.title }}</li> }
          @empty { <li class="empty">Заявок нет</li> }
        </ul>
      }
    }
  `,
})
export class IssuesPage {
  private readonly api = inject(IssueApi);

  /** Каждое нажатие начинает новую загрузку. Прежняя, если ещё идёт, отменяется. */
  protected readonly reload$ = new Subject<void>();
  protected readonly state = toSignal(
    this.reload$.pipe(startWith(undefined), switchMap(() => toLoadState(this.api.list({ page: 0 })))),
    { requireSync: true }, // loading приходит сразу, поэтому undefined в типе не нужен
  );
}
