import { Component, OnDestroy, OnInit } from '@angular/core';
import { distinctUntilChanged, filter, fromEvent, map, takeUntil } from 'rxjs';
import { BaseComponent } from '../core/base.component';
import { PAGE_SIZE } from '../core/issue-api.service';
import { QueueQuery } from '../core/models';
import { QueueStoreService } from './queue-store.service';

@Component({
  selector: 'queue-page',
  standalone: false,
  templateUrl: './queue-page.component.html',
})
export class QueuePageComponent extends BaseComponent implements OnInit, OnDestroy {
  readonly state$ = this.store.state$;
  /** Сколько секунд назад получены данные. */
  seconds = 0;
  private timer?: ReturnType<typeof setInterval>;

  constructor(private store: QueueStoreService) {
    super();
  }

  ngOnInit(): void {
    this.store.load();

    // Загрузка закончилась — счёт заново.
    this.state$.pipe(
      map(state => state.loading),
      distinctUntilChanged(),
      filter(loading => !loading),
      takeUntil(this.destroy$),
    ).subscribe(() => (this.seconds = 0));

    // Дежурный вернулся на вкладку: пока его не было, очередь могла измениться.
    fromEvent(document, 'visibilitychange').pipe(
      filter(() => !document.hidden),
      takeUntil(this.destroy$),
    ).subscribe(() => this.store.load());

    // Внутри зоны: вне её Angular не узнает, что число изменилось.
    this.timer = setInterval(() => this.seconds++, 1000);
  }

  ngOnDestroy(): void {
    super.ngOnDestroy(); // без этого destroy$ молчит и подписки остаются
    clearInterval(this.timer);
  }

  pages(total: number): number {
    return Math.max(1, Math.ceil(total / PAGE_SIZE));
  }

  onFilter(changes: Partial<QueueQuery>): void {
    this.store.load({ ...changes, page: 0 });
  }

  goTo(page: number): void {
    this.store.load({ page });
  }

  reload(): void {
    this.store.load();
  }

  onTake(id: string): void {
    this.store.take(id);
  }

  onRelease(id: string): void {
    this.store.release(id);
  }
}
