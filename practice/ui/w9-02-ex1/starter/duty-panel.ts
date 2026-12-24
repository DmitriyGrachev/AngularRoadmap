import { AsyncPipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { map } from 'rxjs';
import { countdown } from './countdown';

/** Панель дежурного: сколько заявок открыто и сколько осталось до перерыва. */
@Component({
  selector: 'duty-panel',
  imports: [AsyncPipe],
  template: `
    <h2>Дежурство: {{ open$ | async }}</h2>
    <p class="open">Открытых заявок: {{ open$ | async }}</p>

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
  // TODO: на странице два числа, но хватит одного запроса
  protected readonly open$ = this.http.get<{ OPEN: number }>('/api/summary').pipe(map(summary => summary.OPEN));
  protected readonly left = signal<number | null>(null);

  protected start(): void {
    // TODO: повторное нажатие начинает заново, уход со страницы останавливает отсчёт
    countdown(this.from(), this.step()).subscribe(left => this.left.set(left));
  }

  protected stop(): void {
    // TODO: остановить отсчёт и вернуть «Отсчёт не запущен»
  }
}
