// Готовый файл: поля новой заявки. Своих правил здесь нет нарочно: в этом занятии отказывает сервер.
import { afterNextRender, Component, ElementRef, inject, Injector, input, output } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { type NewIssue, PRIORITIES, PRIORITY_LABELS, type Priority } from './issue';

@Component({
  selector: 'issue-form',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <label for="title">Название</label>
      <input id="title" formControlName="title" autocomplete="off" aria-describedby="title-error" [attr.aria-invalid]="refused('title') !== ''" />
      <p class="error" id="title-error">{{ refused('title') }}</p>
      <label for="description">Описание</label>
      <textarea id="description" rows="3" formControlName="description" aria-describedby="description-error" [attr.aria-invalid]="refused('description') !== ''"></textarea>
      <p class="error" id="description-error">{{ refused('description') }}</p>
      <label for="priority">Срочность</label>
      <select id="priority" formControlName="priority">
        @for (priority of priorities; track priority) { <option [value]="priority">{{ labels[priority] }}</option> }
      </select>
      <button class="create" [attr.aria-disabled]="saving()">Создать</button>
    </form>
  `,
})
export class IssueForm {
  readonly saving = input(false);
  readonly submitted = output<NewIssue>();

  protected readonly priorities = PRIORITIES;
  protected readonly labels = PRIORITY_LABELS;
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  protected readonly form = this.builder.group({ title: '', description: '', priority: this.builder.control<Priority>('MEDIUM') });

  /** Ставит отказы к полям. Возвращает тексты, для которых на форме нет места. */
  refuse(fields: Readonly<Record<string, readonly string[]>>): string[] {
    const homeless: string[] = [];
    for (const [field, texts] of Object.entries(fields)) {
      if (field === 'title' || field === 'description') this.form.controls[field].setErrors({ server: texts.join(' ') });
      else homeless.push(...texts);
    }
    afterNextRender(() => this.host.nativeElement.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(), { injector: this.injector });
    return homeless;
  }

  /** Заявка создана: форма готова к следующей. */
  clear(): void {
    this.form.reset();
    this.host.nativeElement.querySelector<HTMLElement>('#title')?.focus();
  }

  protected refused(field: 'title' | 'description'): string {
    return this.form.controls[field].getError('server') ?? '';
  }

  protected submit(): void {
    if (!this.saving()) this.submitted.emit(this.form.getRawValue());
  }
}
