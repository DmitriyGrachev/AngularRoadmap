import { inject, Injectable, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { IssueApiService } from '../core/issue-api.service';
import { MessageService } from '../core/message.service';
import { Issue, QueueQuery, QueueState } from '../core/models';

/** Состояние очереди. Живёт дольше страницы: вернулись — отбор и номер страницы на месте. */
@Injectable()
export class QueueStoreService {
  private readonly api = inject(IssueApiService);
  private readonly messages = inject(MessageService);
  private readonly current = signal<QueueState>({
    query: { status: '', q: '', page: 0 }, items: [], total: 0, loading: true, failed: false,
  });
  readonly state = this.current.asReadonly();
  private request?: Subscription;

  /** Загружает очередь. changes — что изменилось в запросе. */
  load(changes: Partial<QueueQuery> = {}): void {
    const query = { ...this.current().query, ...changes };
    this.current.update(state => ({ ...state, query, loading: true }));
    this.request?.unsubscribe();
    this.request = this.api.list(query).subscribe({
      next: ({ items, total }) => this.current.set({ query, items, total, loading: false, failed: false }),
      error: () => this.current.set({ query, items: [], total: 0, loading: false, failed: true }),
    });
  }

  take(id: string): void {
    this.api.setStatus(id, 'IN_PROGRESS').subscribe({
      next: saved => {
        this.replace(saved);
        this.messages.show(`${id} взята в работу.`);
      },
      error: () => this.messages.show(`${id}: не получилось. Попробуйте ещё раз.`),
    });
  }

  release(id: string): void {
    this.api.setStatus(id, 'OPEN').subscribe({
      next: saved => {
        this.replace(saved);
        this.messages.show(`${id} снова в очереди.`);
      },
      error: () => this.messages.show(`${id}: не получилось. Попробуйте ещё раз.`),
    });
  }

  private replace(saved: Issue): void {
    this.current.update(state => ({ ...state, items: state.items.map(item => item.id === saved.id ? saved : item) }));
  }
}
