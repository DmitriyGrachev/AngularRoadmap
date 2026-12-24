// Готовый файл: страница входа.
import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Session, type User } from './session';

@Component({
  selector: 'login-page',
  template: `
    <h1>Вход</h1>
    <button type="button" (click)="enter({ name: 'Оля', role: 'USER' })">Оля, сотрудник</button>
    <button type="button" (click)="enter({ name: 'Павел', role: 'ADMIN' })">Павел, администратор</button>
  `,
})
export class LoginPage {
  /** Куда вернуться после входа: /login?returnUrl=/issues/ISS-001 */
  readonly returnUrl = input<string>();
  private readonly session = inject(Session);
  private readonly router = inject(Router);

  protected enter(user: User): void {
    this.session.signIn(user);
    this.router.navigateByUrl(this.returnUrl() ?? '/issues');
  }
}
