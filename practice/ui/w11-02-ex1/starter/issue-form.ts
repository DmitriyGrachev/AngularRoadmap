import { Component, inject, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { type IssueDraft, type IssuePriority, PRIORITIES } from './models';

@Component({
  selector: 'issue-form',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <label for="title">Название</label>
      <input id="title" formControlName="title" />

      <label for="priority">Срочность</label>
      <select id="priority" formControlName="priority">
        @for (option of priorities; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
      </select>

      <label for="description">Описание</label>
      <textarea id="description" rows="4" formControlName="description"></textarea>

      <div class="actions"><button type="submit">Создать</button></div>
    </form>
  `, // TODO: ошибки под полями, связь поля с ошибкой, «Проверяем название…»
})
export class IssueForm {
  readonly saved = output<IssueDraft>();
  protected readonly priorities = PRIORITIES;
  private readonly builder = inject(NonNullableFormBuilder);

  // TODO: правила из rules.ts
  protected readonly form = this.builder.group({
    title: '',
    description: '',
    priority: this.builder.control<IssuePriority>('MEDIUM'),
  });

  protected submit(): void {
    // TODO: показать ошибки, дождаться проверки названия, поставить фокус на первое неверное поле
    const { title, description, priority } = this.form.getRawValue();
    this.saved.emit({ title: title.trim(), description, priority });
  }
}
