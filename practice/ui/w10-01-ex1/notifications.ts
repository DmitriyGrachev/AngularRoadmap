import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';
import type { Message } from './message';

/** Сообщения для человека. Отправить может любая страница, показывает их один список. */
@Injectable({ providedIn: 'root' })
export class Notifications {
  // TODO: снаружи можно только слушать, отправляет сообщения метод say
  readonly messages$ = new Subject<Message>();

  say(text: string, kind: Message['kind'] = 'info'): void {
    // TODO: у каждого сообщения свой номер id
    this.messages$.next({ id: 0, kind, text });
  }
}
