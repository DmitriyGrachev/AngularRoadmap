// Готовый файл: итог занятия w10-01.
import { Component, DestroyRef, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import type { Message } from './message';
import { Notifications } from './notifications';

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

  private readonly destroyRef = inject(DestroyRef);
  protected readonly messages = signal<readonly Message[]>([]);

  constructor() {
    inject(Notifications).messages$.pipe(takeUntilDestroyed()).subscribe(message => {
      this.messages.update(messages => [...messages, message]);
      timer(this.time()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.hide(message.id));
    });
  }

  protected hide(id: number): void {
    this.messages.update(messages => messages.filter(message => message.id !== id));
  }
}
