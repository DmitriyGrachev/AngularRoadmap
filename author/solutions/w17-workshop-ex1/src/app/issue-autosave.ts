import { inject, Injectable } from '@angular/core';
import { Autosave } from './autosave';
import { IssueService } from './issue.service';
import type { Issue, IssueStatus } from './models';
import { ONE_CLICK, type SaveQueue, watchOver } from './save-queue';

/** Смена статуса без ожидания. Живёт, пока открыта вкладка: уход со страницы запись не отменяет. */
@Injectable({ providedIn: 'root' })
export class IssueAutosave implements SaveQueue {
  private readonly service = inject(IssueService);
  private readonly queue = new Autosave<Pick<Issue, 'status'>>((id, patch) => this.service.update(id, patch), ONE_CLICK);
  readonly states = this.queue.states;

  constructor() {
    watchOver(this.queue);
  }

  change(id: string, status: IssueStatus): void { this.queue.change(id, { status }); }
  retry(id: string): void { this.queue.retry(id); }
  undo(id: string): void { this.queue.undo(id); }

  /** Заявка глазами человека: его выбор поверх ответа сервера. */
  seen(issue: Issue): Issue {
    return { ...issue, ...this.queue.patches().get(issue.id) };
  }
}
