import { Component, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { map } from 'rxjs';
import { type IssueDraft, type IssuePriority, PRIORITIES } from './models';

@Component({
  selector: 'issue-form',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <label for="title">Название</label>
      <input id="title" formControlName="title" />

      <label for="description">Описание</label>
      <textarea id="description" rows="4" formControlName="description"></textarea>
      <p class="count">{{ length() }} из 2000</p>

      <label for="priority">Срочность</label>
      <select id="priority" formControlName="priority">
        @for (option of priorities; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
      </select>

      <label class="check"><input id="another" type="checkbox" formControlName="another" /> Создать ещё одну</label>

      @if (form.dirty) { <p class="unsaved">Есть несохранённые изменения</p> }
      <div class="actions">
        <button type="submit">Создать</button>
        <button type="button" class="clear" (click)="form.reset()">Очистить</button>
      </div>
    </form>
  `,
})
export class IssueForm {
  readonly saved = output<IssueDraft>();
  protected readonly priorities = PRIORITIES;

  private readonly builder = inject(NonNullableFormBuilder);
  protected readonly form = this.builder.group({
    title: '',
    description: '',
    priority: this.builder.control<IssuePriority>('MEDIUM'),
    another: false,
  });

  /** Значение формы — не signal: без этого счётчик не заметит полей, заполненных кодом. */
  protected readonly length = toSignal(this.form.controls.description.valueChanges.pipe(map(text => text.length)), { initialValue: 0 });

  /** Заполняет переданные поля. Это сделал код, а не человек. */
  fill(draft: Partial<IssueDraft>): void {
    this.form.patchValue(draft);
  }

  protected submit(): void {
    const { another, title, description, priority } = this.form.getRawValue();
    this.saved.emit({ title: title.trim(), description, priority });
    // reset возвращает начальные значения, а переданные ставит вместо них.
    this.form.reset(another ? { another, priority } : {});
  }
}
