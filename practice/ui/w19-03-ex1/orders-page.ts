// Готовый файл: первая страница кассы. На ней есть что потерять и что сломать.
import { HttpClient } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';

@Component({
  selector: 'orders-page',
  template: `
    <h1>Новый заказ</h1>
    <p><label>Комментарий <textarea class="note" rows="3" [value]="note()" (input)="note.set($any($event.target).value)"></textarea></label></p>
    <h2>Сломать</h2>
    <p class="breakers">
      <button type="button" class="in-handler" (click)="inHandler()">Ошибка в обработчике</button>
      <button type="button" class="in-promise" (click)="inPromise()">Promise, который никто не ждёт</button>
      <button type="button" class="in-request" (click)="inRequest()">Отказ сервера, который никто не обработал</button>
      <button type="button" class="again-and-again" (click)="againAndAgain()">Одна и та же ошибка десять раз в секунду</button>
    </p>
  `,
  styles: '.breakers { display: flex; flex-wrap: wrap; gap: 8px; } .breakers button { margin: 0; }',
})
export class OrdersPage {
  private readonly http = inject(HttpClient);
  protected readonly note = signal('');

  protected inHandler(): void { ({} as { order: { total: number } }).order.total.toFixed(); }

  protected inPromise(): void { void Promise.reject(new Error('Чек не напечатан')); }

  // В адресе фамилия покупателя: в отчёт о сбое ей нельзя.
  protected inRequest(): void { this.http.get('/api/orders', { params: { customer: 'Климова' } }).subscribe(); }

  protected againAndAgain(): void {
    let left = 10;
    const timer = setInterval(() => { if (--left === 0) clearInterval(timer); throw new Error('Весы не отвечают'); }, 100);
  }
}
