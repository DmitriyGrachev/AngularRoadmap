import { afterNextRender, Component, DestroyRef, effect, ElementRef, inject, Injector, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { filter, finalize, startWith, take } from 'rxjs';
import type { FieldErrors } from './field-errors';
import { changesOf } from './changes';
import { Issues } from './issues';
import { type Issue, type IssueDraft, type IssuePriority, PRIORITIES } from './models';
import { highNeedsDetails, titleFree, trimmedLength } from './rules';
import { textOf } from './texts';

const EMPTY: IssueDraft = { title: '', description: '', priority: 'MEDIUM' };

@Component({
  selector: 'issue-form',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      @let title = problem('title');
      <label for="title">Название</label>
      <input id="title" formControlName="title" [attr.aria-invalid]="title !== ''" aria-describedby="title-error" />
      <p class="error" id="title-error">{{ title }}</p>
      @if (form.controls.title.pending) { <p class="checking" role="status">Проверяем название…</p> }

      <label for="priority">Срочность</label>
      <select id="priority" formControlName="priority">
        @for (option of priorities; track option.value) { <option [value]="option.value">{{ option.label }}</option> }
      </select>

      @let description = problem('description');
      <label for="description">Описание</label>
      <textarea id="description" rows="4" formControlName="description" [attr.aria-invalid]="description !== ''" aria-describedby="description-error"></textarea>
      <p class="error" id="description-error">{{ description }}</p>

      <div class="actions"><button type="submit">{{ issue() ? 'Сохранить' : 'Создать' }}</button></div>
    </form>
  `,
})
export class IssueForm {
  /** Заявка, которую правят. Нет — создают новую. */
  readonly issue = input<Issue>();
  readonly saved = output<IssueDraft>();
  protected readonly priorities = PRIORITIES;
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly form = this.builder.group({
    title: this.builder.control('', { validators: trimmedLength(3, 120), asyncValidators: titleFree(inject(Issues), () => this.issue()) }),
    description: this.builder.control('', trimmedLength(0, 2000)),
    priority: this.builder.control<IssuePriority>('MEDIUM'),
  }, { validators: highNeedsDetails });

  /** Человек нажал «Создать», а проверка названия ещё идёт. */
  private waiting = false;

  /** Ошибка поля словами. До первого ухода из поля молчим: человек ещё печатает. */
  protected problem(field: 'title' | 'description'): string {
    const control = this.form.controls[field];
    if (!control.touched) return '';
    return textOf(control.errors) || (field === 'description' ? textOf(this.form.errors) : '');
  }

  constructor() {
    // reset, а не patchValue: загруженное — не правка, форма остаётся нетронутой.
    effect(() => { const issue = this.issue(); if (issue) this.form.reset(issue); });
  }

  /** Отличается ли набранное от заявки. */
  hasChanges(): boolean {
    // dirty не подходит: дописали букву и стёрли — менять уже нечего.
    return Object.keys(changesOf(this.issue() ?? EMPTY, this.form.getRawValue())).length > 0;
  }

  /** Ставит ошибки сервера к полям. Возвращает тексты, для которых на форме нет места. */
  refuse(errors: FieldErrors): string[] {
    const homeless: string[] = [];
    for (const [field, texts] of Object.entries(errors)) {
      // У срочности нет места для текста: её ошибка ушла бы в никуда.
      if (field !== 'title' && field !== 'description') { homeless.push(...texts); continue; }
      // Новое значение поля само уберёт эту ошибку: правила запустятся заново.
      this.form.controls[field].setErrors({ server: texts.join(' ') });
    }
    // Сейчас поля ещё выключены, а выключенное поле фокус не примет.
    afterNextRender(() => this.focusFirstProblem(), { injector: this.injector });
    return homeless;
  }

  protected submit(): void {
    if (this.waiting) return;
    this.form.markAllAsTouched();
    this.waiting = true;
    // PENDING — ещё не INVALID. Без ожидания форма ушла бы непроверенной.
    this.form.statusChanges.pipe(
      startWith(this.form.status),
      filter(status => status !== 'PENDING'),
      take(1),
      finalize(() => (this.waiting = false)),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(status => {
      if (status === 'INVALID') { this.focusFirstProblem(); return; }
      const { title, description, priority } = this.form.getRawValue();
      this.saved.emit({ title: title.trim(), description, priority });
    });
  }

  private focusFirstProblem(): void {
    const field = (['title', 'description'] as const).find(name => this.problem(name) !== '');
    this.host.nativeElement.querySelector<HTMLElement>(`#${field}`)?.focus();
  }
}
