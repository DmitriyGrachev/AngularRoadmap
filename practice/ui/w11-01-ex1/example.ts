import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'mail-settings',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      <label for="mail">Адрес для писем</label>
      <input id="mail" type="email" formControlName="mail" />

      <fieldset>
        <legend>Как часто</legend>
        <label><input type="radio" value="DAY" formControlName="often" /> Раз в день</label>
        <label><input type="radio" value="WEEK" formControlName="often" /> Раз в неделю</label>
      </fieldset>

      <div>
        <button type="button" (click)="form.patchValue({ mail: 'olga@example.com' })">Заполнить сразу</button>
        <button type="button" (click)="later()">Заполнить через секунду</button>
        <button type="button" (click)="form.reset()">Как было</button>
      </div>
    </form>

    <table>
      <thead><tr><th>Поле</th><th>Значение</th><th>dirty</th><th>touched</th></tr></thead>
      <tbody>
        <tr><td>mail</td><td>{{ form.controls.mail.value }}</td><td>{{ form.controls.mail.dirty }}</td><td>{{ form.controls.mail.touched }}</td></tr>
        <tr><td>often</td><td>{{ form.controls.often.value }}</td><td>{{ form.controls.often.dirty }}</td><td>{{ form.controls.often.touched }}</td></tr>
      </tbody>
    </table>
  `,
})
export class MailSettings {
  protected readonly form = inject(NonNullableFormBuilder).group({ mail: '', often: 'WEEK' });
  /** Тот же адрес как signal. Пока не используется: понадобится в опыте 4. */
  protected readonly mail = toSignal(this.form.controls.mail.valueChanges, { initialValue: '' });

  /** Так приходят данные с сервера: позже и не от нажатия. */
  protected later(): void {
    setTimeout(() => this.form.patchValue({ mail: 'ivan@example.com' }), 1000);
  }
}
