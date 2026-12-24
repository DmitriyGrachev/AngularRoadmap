// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w10-01, рядом — npm.cmd run practice:api
import { Component, inject, signal } from '@angular/core';
import { ClockExample } from './example';
import { Notifications } from './notifications';
import { SummaryBadge } from './summary-badge';
import { SummaryStore } from './summary-store';
import { ToastList } from './toast-list';

@Component({
  selector: 'lesson-preview',
  imports: [ClockExample, SummaryBadge, ToastList],
  template: `
    <section class="preview"><h2>Разобранный пример</h2><clock-example /></section>
    <section class="preview">
      <h2>Числа</h2>
      <button type="button" (click)="store.refresh()">Обновить</button>
      <button type="button" (click)="third.set(!third())">{{ third() ? 'Убрать третье место' : 'Показать третье место' }}</button>
      <summary-badge /> <summary-badge /> @if (third()) { <summary-badge /> }
    </section>
    <section class="preview">
      <h2>Сообщения</h2>
      <button type="button" (click)="notifications.say('Заявка сохранена')">Сообщить</button>
      <button type="button" (click)="notifications.say('Сервер не ответил', 'problem')">Сообщить о неудаче</button>
      <button type="button" (click)="late.set(!late())">{{ late() ? 'Убрать второй список' : 'Показать второй список' }}</button>
    </section>
    <div class="toasts"><toast-list /> @if (late()) { <toast-list /> }</div>
  `,
})
export class Preview {
  protected readonly notifications = inject(Notifications);
  protected readonly store = inject(SummaryStore);
  protected readonly third = signal(false);
  protected readonly late = signal(false);
}
