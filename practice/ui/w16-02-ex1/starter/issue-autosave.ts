import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Autosave } from './autosave';

export interface IssuePatch { readonly title?: string; readonly status?: string; readonly priority?: string }

/** Правки заявок. Живёт, пока открыта вкладка: уход со страницы записи не отменяет. */
@Injectable({ providedIn: 'root' })
export class IssueAutosave {
  private readonly http = inject(HttpClient);
  private readonly queue = new Autosave<IssuePatch>(
    (id, patch) => this.http.patch(`/api/issues/${encodeURIComponent(id)}`, patch),
    { pause: 400, retries: [1000, 2000, 4000], temporary: () => false }, // TODO: какие отказы пройдут сами?
  );
  readonly states = this.queue.states;
  readonly unsaved = this.queue.unsaved;

  // TODO: пока есть несохранённое, браузер переспрашивает при закрытии вкладки
  // TODO: связь вернулась (событие online) — несохранённое уходит само

  change(id: string, patch: IssuePatch): void { this.queue.change(id, patch); }
  retry(id: string): void { this.queue.retry(id); }
}
