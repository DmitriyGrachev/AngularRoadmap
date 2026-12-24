import { Component, computed, inject } from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { filter, fromEvent, switchMap, timer } from 'rxjs';
import { PAGE_SIZE } from '../core/issue-api.service';
import { QueueQuery } from '../core/models';
import { QueueFilterComponent } from './queue-filter.component';
import { QueueStoreService } from './queue-store.service';
import { QueueTableComponent } from './queue-table.component';

@Component({
  selector: 'queue-page',
  imports: [QueueFilterComponent, QueueTableComponent],
  templateUrl: './queue-page.component.html',
})
export class QueuePageComponent {
  private readonly store = inject(QueueStoreService);
  protected readonly state = this.store.state;

  /** Сколько секунд назад получены данные. Каждая законченная загрузка начинает счёт заново. */
  protected readonly seconds = toSignal(
    toObservable(computed(() => this.state().loading)).pipe(
      filter(loading => !loading),
      switchMap(() => timer(0, 1000)),
    ),
    { initialValue: 0 },
  );

  constructor() {
    this.store.load();

    // Дежурный вернулся на вкладку: пока его не было, очередь могла измениться.
    fromEvent(document, 'visibilitychange').pipe(
      filter(() => !document.hidden),
      takeUntilDestroyed(),
    ).subscribe(() => this.store.load());
  }

  protected pages(total: number): number {
    return Math.max(1, Math.ceil(total / PAGE_SIZE));
  }

  protected onFilter(changes: Partial<QueueQuery>): void {
    this.store.load({ ...changes, page: 0 });
  }

  protected goTo(page: number): void {
    this.store.load({ page });
  }

  protected reload(): void {
    this.store.load();
  }

  protected onTake(id: string): void {
    this.store.take(id);
  }

  protected onRelease(id: string): void {
    this.store.release(id);
  }
}
