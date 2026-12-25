import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { Autosave } from './autosave';
import { IssueService } from './issue.service';
import type { Issue, IssueStatus } from './models';

/** Нет связи, сервер перегружен или его перезапускают. Остальное само не пройдёт. */
const TEMPORARY = [0, 502, 503, 504];

/** Смена статуса без ожидания. Живёт, пока открыта вкладка: уход со страницы запись не отменяет. */
@Injectable({ providedIn: 'root' })
export class IssueAutosave {
  private readonly service = inject(IssueService);
  private readonly queue = new Autosave<Pick<Issue, 'status'>>(
    (id, patch) => this.service.update(id, patch),
    { pause: 0, retries: [1000, 2000, 4000], temporary: error => error instanceof HttpErrorResponse && TEMPORARY.includes(error.status) },
  );
  readonly states = this.queue.states;
  /** Заявки, чей статус никак не сохранится. О них напоминает шапка. */
  readonly troubled = computed(() => [...this.states()].filter(([, { kind }]) => kind === 'retrying' || kind === 'failed').map(([id]) => id));

  constructor() {
    fromEvent(window, 'beforeunload').pipe(takeUntilDestroyed()).subscribe(event => {
      if (this.queue.unsaved()) event.preventDefault();
    });
    fromEvent(window, 'online').pipe(takeUntilDestroyed()).subscribe(() => {
      for (const [id, { kind }] of this.states()) if (kind === 'failed') this.retry(id);
    });
  }

  change(id: string, status: IssueStatus): void { this.queue.change(id, { status }); }
  retry(id: string): void { this.queue.retry(id); }
  undo(id: string): void { this.queue.undo(id); }

  /** Заявка глазами человека: его выбор поверх ответа сервера. */
  seen(issue: Issue): Issue {
    return { ...issue, ...this.queue.patches().get(issue.id) };
  }
}
