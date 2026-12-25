import { inject, Injectable, linkedSignal, signal } from '@angular/core';
import { type Observable, of } from 'rxjs';
import { Session } from './session';

/** Один разговор о входе на всю страницу, сколько бы запросов его ни ждало. */
@Injectable({ providedIn: 'root' })
export class SignInAgain {
  private readonly session = inject(Session);
  /** Окно открыто. */
  readonly asking = signal(false);
  /** Идёт запрос на вход. */
  readonly pending = signal(false);
  /** Почему войти не вышло. */
  readonly problem = signal('');
  /** Сервер нас больше не узнаёт: страница показывает кнопку «Войти». Новый вход, где бы он ни случился, сбрасывает это сам. */
  readonly needed = linkedSignal({ source: this.session.visits, computation: () => false });

  /** Открывает окно. true — вошли снова, false — «Не сейчас». */
  ask(): Observable<boolean> {
    // TODO
    return of(false);
  }

  submit(password: string): void {
    // TODO
  }

  cancel(): void {
    // TODO
  }
}
