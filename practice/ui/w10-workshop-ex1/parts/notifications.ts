// Готовый файл: итог занятия w10-01.
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import type { Message } from './message';

/** Сообщения для человека. Отправить может любая страница, показывает их один список. */
@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly sent$ = new Subject<Message>();
  private lastId = 0;

  /** Событие, а не состояние: кто подписался позже, прежних сообщений не увидит. */
  readonly messages$ = this.sent$.asObservable();

  say(text: string, kind: Message['kind'] = 'info'): void {
    this.sent$.next({ id: ++this.lastId, kind, text });
  }
}
