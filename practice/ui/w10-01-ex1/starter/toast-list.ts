import { Component, input, signal } from '@angular/core';
import type { Message } from './message';

/** Показывает сообщения по мере поступления. Каждое исчезает само. */
@Component({
  selector: 'toast-list',
  template: `
    <div role="status">
      @for (message of messages(); track message.id) {
        <p class="toast" [class.problem]="message.kind === 'problem'">
          <span class="text">{{ message.text }}</span>
          <button type="button" class="close" [attr.aria-label]="'Скрыть: ' + message.text" (click)="hide(message.id)">×</button>
        </p>
      }
    </div>
  `,
})
export class ToastList {
  /** Сколько миллисекунд сообщение остаётся на экране. */
  readonly time = input(4000);

  protected readonly messages = signal<readonly Message[]>([]);

  constructor() {
    // TODO: слушать Notifications, добавлять сообщение и убирать его через time() мс
  }

  protected hide(id: number): void {
    this.messages.update(messages => messages.filter(message => message.id !== id));
  }
}
