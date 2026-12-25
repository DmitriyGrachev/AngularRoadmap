// Готовый файл: форма, которая ничего не знает о том, как устроены её поля.
import { JsonPipe } from '@angular/common';
import { Component } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { DurationInput } from './duration-input';
import type { IssuePriority } from './models';
import { PrioritySwitch } from './priority-switch';

@Component({
  selector: 'time-note',
  imports: [DurationInput, JsonPipe, MatFormFieldModule, MatInputModule, PrioritySwitch, ReactiveFormsModule],
  template: `
    <form [formGroup]="form">
      @let spent = form.controls.spent;
      <label for="spent">Сколько заняла работа</label>
      <input id="spent" class="spent" durationInput formControlName="spent" placeholder="1 ч 30 мин" [attr.aria-invalid]="spent.touched && spent.invalid" aria-describedby="spent-error" />
      <p class="error" id="spent-error">
        @if (spent.touched) {
          @if (spent.hasError('duration')) { Не понимаю. Напишите «90», «1:30» или «1 ч 30 мин». }
          @else if (spent.hasError('required')) { Напишите, сколько заняла работа. }
          @else if (spent.hasError('max')) { Не больше восьми часов. }
        }
      </p>

      <p id="urgency">Срочность</p>
      <priority-switch formControlName="priority" aria-labelledby="urgency" />
    </form>

    <p>
      <button type="button" class="load" (click)="form.reset({ spent: 95, priority: 'HIGH' })">Загрузить</button>
      <button type="button" class="clear" (click)="form.reset()">Очистить</button>
      <button type="button" class="off" (click)="form.disabled ? form.enable() : form.disable()">{{ form.disabled ? 'Включить' : 'Выключить' }}</button>
    </p>
    <pre class="preview-log">{{ form.getRawValue() | json }}
{{ form.status }}, dirty {{ form.dirty }}, touched {{ form.touched }}</pre>

    <mat-form-field appearance="outline">
      <mat-label>То же поле внутри Material</mat-label>
      <input matInput durationInput [formControl]="planned" />
      <mat-error>{{ planned.hasError('duration') ? 'Не понимаю. Напишите «1:30».' : 'Напишите, сколько займёт.' }}</mat-error>
    </mat-form-field>
  `,
})
export class TimeNote {
  protected readonly form = new FormGroup({
    spent: new FormControl<number | null>(null, [Validators.required, Validators.max(480)]),
    priority: new FormControl<IssuePriority>('MEDIUM', { nonNullable: true }),
  });
  protected readonly planned = new FormControl<number | null>(45, Validators.required);
}
