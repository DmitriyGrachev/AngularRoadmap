import { JsonPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

@Component({
  selector: 'server-refusal',
  imports: [JsonPipe, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <label>Логин <input formControlName="login" /></label>
      <label>Почта <input formControlName="email" /></label>
    </form>
    <p>
      <button type="button" (click)="refuse()">Сервер: логин занят</button>
      <button type="button" (click)="form.disable()">Выключить форму</button>
      <button type="button" (click)="form.enable()">Включить форму</button>
    </p>
    <p>Ошибки логина: <code class="login">{{ form.controls.login.errors | json }}</code>, форма: <code class="status">{{ form.status }}</code></p>
  `,
})
export class ServerRefusal {
  protected readonly form = inject(NonNullableFormBuilder).group({ login: ['olga', Validators.required], email: 'olga@example.com' });

  protected refuse(): void {
    this.form.controls.login.setErrors({ server: 'Такой логин уже занят.' });
  }
}
