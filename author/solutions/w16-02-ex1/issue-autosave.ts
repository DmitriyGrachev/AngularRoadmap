import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { fromEvent } from 'rxjs';
import { Autosave } from './autosave';

export interface IssuePatch { readonly title?: string; readonly status?: string; readonly priority?: string }

/** Нет связи, сервер перегружен или его перезапускают. Остальное само не пройдёт. */
const TEMPORARY = [0, 502, 503, 504];

/** Правки заявок. Живёт, пока открыта вкладка: уход со страницы записи не отменяет. */
@Injectable({ providedIn: 'root' })
export class IssueAutosave {
  private readonly http = inject(HttpClient);
  private readonly queue = new Autosave<IssuePatch>(
    (id, patch) => this.http.patch(`/api/issues/${encodeURIComponent(id)}`, patch),
    { pause: 400, retries: [1000, 2000, 4000], temporary: error => error instanceof HttpErrorResponse && TEMPORARY.includes(error.status) },
  );
  readonly states = this.queue.states;
  readonly unsaved = this.queue.unsaved;

  constructor() {
    fromEvent(window, 'beforeunload').pipe(takeUntilDestroyed()).subscribe(event => {
      if (this.unsaved()) event.preventDefault();
    });
    fromEvent(window, 'online').pipe(takeUntilDestroyed()).subscribe(() => {
      for (const [id, { kind }] of this.states()) if (kind === 'failed') this.retry(id);
    });
  }

  change(id: string, patch: IssuePatch): void { this.queue.change(id, patch); }
  retry(id: string): void { this.queue.retry(id); }
}
