// Готовый файл: сервер уведомлений. Отвечает через 0,8 с, отказ включают на странице занятия.
import { Injectable, signal } from '@angular/core';
import { defer, delay, map, type Observable, of, switchMap, throwError, timer } from 'rxjs';

export interface Notice { readonly id: string; readonly text: string; readonly read: boolean }

const TEXTS = ['Заявка ISS-004 просрочена', 'Ольга ответила в ISS-011', 'Назначена заявка ISS-019', 'Отчёт за месяц готов', 'Завтра обновление сервера'];
const ARRIVED = ['Клиент ответил в ISS-021', 'Новая заявка ISS-033', 'Иван взял ISS-007'];

@Injectable({ providedIn: 'root' })
export class NoticesApi {
  /** Отказывать на каждый запрос. */
  readonly failing = signal(false);
  private notices: readonly Notice[] = TEXTS.map((text, index) => ({ id: `n${index + 1}`, text, read: index === 3 }));

  list(): Observable<readonly Notice[]> { return this.answer(() => this.notices); }
  read(id: string): Observable<void> { return this.answer(() => this.mark([id])); }
  /** Один запрос на все номера сразу. */
  readAll(ids: readonly string[]): Observable<void> { return this.answer(() => this.mark(ids)); }

  /** На сервере появилось новое уведомление. */
  arrive(): Notice {
    const id = this.notices.length + 1, notice: Notice = { id: `n${id}`, text: ARRIVED[id % ARRIVED.length], read: false };
    this.notices = [notice, ...this.notices];
    return notice;
  }

  private mark(ids: readonly string[]): void {
    this.notices = this.notices.map(notice => ids.includes(notice.id) ? { ...notice, read: true } : notice);
  }

  /** Запрос начинается с подпиской. Отписались раньше ответа — сервер его не выполнит. */
  private answer<T>(work: () => T): Observable<T> {
    return defer(() => this.failing() ? timer(800).pipe(switchMap(() => throwError(() => new Error('Сервер не отвечает.')))) : of(null).pipe(delay(800), map(work)));
  }
}
