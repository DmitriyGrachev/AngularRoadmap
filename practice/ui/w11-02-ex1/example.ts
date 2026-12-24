import { JsonPipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { type AbstractControl, NonNullableFormBuilder, ReactiveFormsModule, type ValidationErrors, Validators } from '@angular/forms';

/** Правило группы: ему нужны оба поля сразу. */
function samePasswords(form: AbstractControl<{ password?: string; repeat?: string }>): ValidationErrors | null {
  return form.value.password === form.value.repeat ? null : { different: true };
}

@Component({
  selector: 'new-account',
  imports: [JsonPipe, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <label for="name">Имя</label> <input id="name" formControlName="name" /> <code>{{ form.controls.name.errors | json }}</code>
      <label for="email">Почта</label> <input id="email" formControlName="email" /> <code>{{ form.controls.email.errors | json }}</code>
      <label for="password">Пароль</label> <input id="password" formControlName="password" /> <code>{{ form.controls.password.errors | json }}</code>
      <label for="repeat">Ещё раз</label> <input id="repeat" formControlName="repeat" /> <code>{{ form.controls.repeat.errors | json }}</code>
    </form>
    <p>Ошибки группы: <code>{{ form.errors | json }}</code>, статус формы: <code>{{ form.status }}</code></p>
  `,
})
export class NewAccount {
  private readonly builder = inject(NonNullableFormBuilder);
  protected readonly form = this.builder.group({
    name: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', Validators.email],
    password: ['', Validators.pattern(/\d/)],
    repeat: '',
  }, { validators: samePasswords });
}
