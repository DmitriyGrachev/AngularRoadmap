// Готовый файл: поля из занятия w12-02, правка и ошибки сервера из w11-05.
import { afterNextRender, Component, computed, effect, ElementRef, inject, Injector, input, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import type { ErrorStateMatcher } from '@angular/material/core';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { changesOf } from './changes';
import type { FieldErrors } from './field-errors';
import { type IssueDraft, type IssuePriority, PRIORITIES, PRIORITY_LABELS } from './models';
import { highNeedsDetails, trimmedLength } from './rules';
import { textOf } from './texts';

const EMPTY: IssueDraft = { title: '', description: '', priority: 'MEDIUM' };

/** Поля заявки без кнопок. Кнопка снаружи отправляет её так: <button type="submit" form="issue-form">. */
@Component({
  selector: 'issue-form',
  imports: [MatInputModule, MatSelectModule, ReactiveFormsModule],
  templateUrl: './issue-form.html',
  styles: `form { display: grid; gap: 8px; padding-top: 8px; }`,
})
export class IssueForm {
  /** Заявка, которую правят. null — создают новую. */
  readonly issue = input<IssueDraft | null>(null);
  /** Правильно заполненная форма отправлена. */
  readonly saved = output<IssueDraft>();

  protected readonly priorities = PRIORITIES;
  protected readonly labels = PRIORITY_LABELS;
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly form = this.builder.group({
    title: this.builder.control('', trimmedLength(3, 120)),
    description: this.builder.control('', trimmedLength(0, 2000)),
    priority: this.builder.control<IssuePriority>('MEDIUM'),
  }, { validators: highNeedsDetails });

  private readonly changes = toSignal(this.form.valueChanges);
  protected readonly length = computed(() => { this.changes(); return this.form.getRawValue().description.length; });

  protected readonly descriptionState: ErrorStateMatcher = {
    isErrorState: (control, form) => Boolean(control && (control.touched || form?.submitted) && (control.invalid || this.form.errors)),
  };

  constructor() {
    effect(() => this.form.reset(this.issue() ?? EMPTY));
  }

  /** Отличается ли набранное от заявки, а у новой — от пустой формы. */
  hasChanges(): boolean {
    return Object.keys(changesOf(this.issue() ?? EMPTY, this.form.getRawValue())).length > 0;
  }

  /** Ставит ошибки сервера к полям и переводит туда фокус. Возвращает тексты, которым на форме нет места. */
  refuse(errors: FieldErrors): string[] {
    const homeless: string[] = [];
    for (const [field, texts] of Object.entries(errors)) {
      if (field === 'title' || field === 'description') this.form.controls[field].setErrors({ server: texts.join(' ') });
      else homeless.push(...texts);
    }
    afterNextRender(() => this.focusFirstProblem(), { injector: this.injector });
    return homeless;
  }

  protected problem(field: 'title' | 'description'): string {
    return textOf(this.form.controls[field].errors) || (field === 'description' ? textOf(this.form.errors) : '');
  }

  protected submit(): void {
    if (this.form.invalid) { this.focusFirstProblem(); return; }
    const { title, description, priority } = this.form.getRawValue();
    this.saved.emit({ title: title.trim(), description, priority });
  }

  private focusFirstProblem(): void {
    const field = (['title', 'description'] as const).find(name => this.problem(name) !== '');
    this.host.nativeElement.querySelector<HTMLElement>(`#${field}`)?.focus();
  }
}
