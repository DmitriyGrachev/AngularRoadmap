import { HttpClient } from '@angular/common/http';
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { map, type Subscription } from 'rxjs';
import { countdown } from './countdown';

/** Панель дежурного: сколько заявок открыто и сколько осталось до перерыва. */
@Component({
  selector: 'duty-panel',
  template: `
    <h2>Дежурство: {{ open() }}</h2>
    <p class="open">Открытых заявок: {{ open() }}</p>

    <p class="left">
      @if (left() === null) { Отсчёт не запущен } @else if (left() === 0) { Время вышло } @else { Осталось: {{ left() }} }
    </p>
    <button type="button" class="start" (click)="start()">Начать</button>
    <button type="button" class="stop" [disabled]="left() === null" (click)="stop()">Остановить</button>
  `,
})
export class DutyPanel {
  /** С какого числа считать и сколько миллисекунд длится шаг. */
  readonly from = input(10);
  readonly step = input(1000);

  private readonly http = inject(HttpClient);
  private readonly destroyRef = inject(DestroyRef);
  private running?: Subscription;

  /** Одна подписка на весь компонент, сколько бы раз шаблон ни читал значение. */
  protected readonly open = toSignal(this.http.get<{ OPEN: number }>('/api/summary').pipe(map(summary => summary.OPEN)));
  protected readonly left = signal<number | null>(null);

  protected start(): void {
    this.running?.unsubscribe();
    this.running = countdown(this.from(), this.step())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(left => this.left.set(left));
  }

  protected stop(): void {
    this.running?.unsubscribe();
    this.left.set(null);
  }
}
