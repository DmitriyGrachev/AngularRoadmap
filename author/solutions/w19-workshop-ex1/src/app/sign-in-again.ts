import { inject, Injectable, linkedSignal, signal } from '@angular/core';
import { finalize, type Observable, Subject } from 'rxjs';
import { problemOf } from './problem';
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
  /** Все, кто ждёт ответа. null — никого не спрашиваем. */
  private waiting: Subject<boolean> | null = null;

  /** Открывает окно. true — вошли снова, false — «Не сейчас». */
  ask(): Observable<boolean> {
    if (!this.waiting) {
      this.waiting = new Subject();
      this.problem.set('');
      this.asking.set(true);
    }
    return this.waiting.asObservable();
  }

  /** Входит тот же человек: чужие правки под другим именем повторять нельзя. */
  submit(password: string): void {
    const user = this.session.user();
    if (!user || this.pending()) return;
    this.pending.set(true);
    this.problem.set('');
    this.session.signIn(user.login, password).pipe(finalize(() => this.pending.set(false))).subscribe({
      next: () => this.close(true),
      error: (error: unknown) => this.problem.set(problemOf(error).text),
    });
  }

  cancel(): void {
    this.close(false);
  }

  private close(entered: boolean): void {
    const waiting = this.waiting;
    // Сначала забываем: тот, кто ждал, может тут же спросить снова.
    this.waiting = null;
    this.asking.set(false);
    waiting?.next(entered);
    waiting?.complete();
  }
}
