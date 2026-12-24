import { Injectable } from '@angular/core';
import { BehaviorSubject, Subscription } from 'rxjs';
import { IssueApiService } from '../core/issue-api.service';
import { MessageService } from '../core/message.service';
import { QueueQuery, QueueState } from '../core/models';

/** Состояние очереди. Живёт дольше страницы: вернулись — отбор и номер страницы на месте. */
@Injectable()
export class QueueStoreService {
  private readonly state = new BehaviorSubject<QueueState>({
    query: { status: '', q: '', page: 0 }, items: [], total: 0, loading: true, failed: false,
  });
  readonly state$ = this.state.asObservable();
  private request?: Subscription;

  constructor(private api: IssueApiService, private messages: MessageService) {}

  /** Загружает очередь. changes — что изменилось в запросе. */
  load(changes: Partial<QueueQuery> = {}): void {
    const query = { ...this.state.value.query, ...changes };
    this.state.next({ ...this.state.value, query, loading: true });
    this.request?.unsubscribe();
    this.request = this.api.list(query).subscribe({
      next: page => this.state.next({ query, items: page.items, total: page.total, loading: false, failed: false }),
      error: () => this.state.next({ query, items: [], total: 0, loading: false, failed: true }),
    });
  }

  take(id: string): void {
    this.api.setStatus(id, 'IN_PROGRESS').subscribe({
      next: saved => {
        const issue = this.state.value.items.find(item => item.id === id);
        if (issue) issue.status = saved.status;
        this.state.next(this.state.value);
        this.messages.show(`${id} взята в работу.`);
      },
      error: () => this.messages.show(`${id}: не получилось. Попробуйте ещё раз.`),
    });
  }

  release(id: string): void {
    this.api.setStatus(id, 'OPEN').subscribe({
      next: saved => {
        const issue = this.state.value.items.find(item => item.id === id);
        if (issue) issue.status = saved.status;
        this.state.next(this.state.value);
        this.messages.show(`${id} снова в очереди.`);
      },
      error: () => this.messages.show(`${id}: не получилось. Попробуйте ещё раз.`),
    });
  }
}
