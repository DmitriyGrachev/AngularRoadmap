// Готовый файл: итог занятия w10-04.
import { Component, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { explain } from './explain';
import { Session } from './session';

@Component({
  selector: 'login-page',
  template: `
    <h1>Вход</h1>
    @if (expired()) { <p class="expired" role="status">Вход истёк. Войдите снова, и вы вернётесь на прежнюю страницу.</p> }
    <form (submit)="$event.preventDefault(); submit(login.value, password.value)">
      <label>Логин <input #login name="login" autocomplete="username" required /></label>
      <label>Пароль <input #password name="password" type="password" autocomplete="current-password" required /></label>
      @if (problem()) { <p class="problem" role="alert">{{ problem() }}</p> }
      <button type="submit" [disabled]="pending()">{{ pending() ? 'Входим…' : 'Войти' }}</button>
    </form>
  `,
})
export class LoginPage {
  /** Из адреса: куда вернуться и почему попросили войти снова. */
  readonly returnUrl = input<string>();
  readonly expired = input<string>();

  protected readonly pending = signal(false);
  protected readonly problem = signal('');
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected submit(login: string, password: string): void {
    if (this.pending()) return;
    this.pending.set(true);
    this.problem.set('');
    this.session.signIn(login, password).subscribe({
      // replaceUrl: кнопка «Назад» не должна возвращать на страницу входа.
      next: () => this.router.navigateByUrl(this.returnUrl() ?? '/', { replaceUrl: true }),
      error: (error: unknown) => {
        this.problem.set(explain(error));
        this.pending.set(false);
      },
    });
  }
}
