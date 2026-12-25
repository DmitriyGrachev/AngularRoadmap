import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { explain } from './explain';
import { Session } from './session';

/** Для тех, кто ещё не вошёл. Закончился вход посреди работы — спросит SignInDialog. */
@Component({
  selector: 'app-login-page',
  template: `
    <h1>Вход</h1>
    <form class="panel login" (submit)="$event.preventDefault(); submit(login.value, password.value)">
      <label>Логин <input #login name="login" autocomplete="username" required /></label>
      <label>Пароль <input #password name="password" type="password" autocomplete="current-password" required /></label>
      <p class="problem" role="alert">{{ problem() }}</p>
      <button type="submit" [attr.aria-disabled]="pending()">{{ pending() ? 'Входим…' : 'Войти' }}</button>
    </form>
  `,
})
export class LoginPage {
  /** Из адреса: куда вернуться. */
  readonly returnUrl = input<string>();

  protected readonly pending = signal(false);
  protected readonly problem = signal('');
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected submit(login: string, password: string): void {
    if (this.pending()) return;
    this.pending.set(true);
    this.problem.set('');
    this.session.signIn(login, password).pipe(finalize(() => this.pending.set(false))).subscribe({
      // replaceUrl: кнопка «Назад» не должна возвращать на страницу входа.
      next: () => void this.router.navigateByUrl(this.returnUrl() ?? '/', { replaceUrl: true }),
      error: (error: unknown) => this.problem.set(explain(error)),
    });
  }
}
