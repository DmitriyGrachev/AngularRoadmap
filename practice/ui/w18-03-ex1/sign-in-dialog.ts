// Готовый файл: окно поверх страницы. Всё, что было на странице, остаётся на месте.
import { Component, effect, type ElementRef, inject, viewChild } from '@angular/core';
import { Session } from './session';
import { SignInAgain } from './sign-in-again';

@Component({
  selector: 'sign-in-dialog',
  template: `
    <dialog #box aria-labelledby="sign-in-title" (cancel)="$event.preventDefault(); again.cancel()">
      <h2 id="sign-in-title">Вход закончился</h2>
      <p>Набранное на месте. Введите пароль, и страница продолжит сама.</p>
      <form (submit)="$event.preventDefault(); again.submit(password.value); password.value = ''">
        <label>Логин <input name="login" autocomplete="username" readonly [value]="session.user()?.login ?? ''" /></label>
        <label>Пароль <input #password name="password" type="password" autocomplete="current-password" autofocus /></label>
        <p class="problem" role="alert">{{ again.problem() }}</p>
        <button class="enter" [attr.aria-disabled]="again.pending()">{{ again.pending() ? 'Входим…' : 'Войти и продолжить' }}</button>
        <button type="button" class="later" (click)="again.cancel()">Не сейчас</button>
      </form>
    </dialog>
  `,
})
export class SignInDialog {
  protected readonly again = inject(SignInAgain);
  protected readonly session = inject(Session);
  private readonly box = viewChild.required<ElementRef<HTMLDialogElement>>('box');

  constructor() {
    effect(() => {
      const box = this.box().nativeElement, asking = this.again.asking();
      if (asking && !box.open) box.showModal();
      if (!asking && box.open) box.close();
    });
  }
}
