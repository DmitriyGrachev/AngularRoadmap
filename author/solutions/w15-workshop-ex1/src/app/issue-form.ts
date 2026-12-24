import { afterNextRender, Component, DestroyRef, effect, ElementRef, inject, Injector, input, output } from '@angular/core';
import { outputFromObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { filter, finalize, map, startWith, take } from 'rxjs';
import { changesOf } from './changes';
import type { FieldErrors } from './field-errors';
import { IssueService } from './issue.service';
import { type Issue, type IssueDraft, type IssuePriority, PRIORITIES, PRIORITY_LABELS } from './models';
import { highNeedsDetails, titleFree, trimmedLength } from './rules';
import { textOf } from './texts';

const EMPTY: IssueDraft = { title: '', description: '', priority: 'MEDIUM' };

/** Поля заявки. Не знает, создают её или правят, и ничего не отправляет. */
@Component({
  selector: 'app-issue-form',
  imports: [ReactiveFormsModule],
  templateUrl: './issue-form.html',
})
export class IssueForm {
  /** Заявка, которую правят. */
  readonly issue = input<Issue | null>(null);
  /** С чего начать новую. */
  readonly draft = input<IssueDraft | null>(null);
  readonly saved = output<IssueDraft>();

  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly form = this.builder.group({
    title: this.builder.control('', { validators: trimmedLength(3, 120), asyncValidators: titleFree(inject(IssueService), () => this.issue() ?? undefined) }),
    description: this.builder.control('', trimmedLength(0, 2000)),
    priority: this.builder.control<IssuePriority>('MEDIUM'),
  }, { validators: highNeedsDetails });

  /** Набранное после каждой правки: из этого страница делает черновик. */
  readonly changed = outputFromObservable(this.form.valueChanges.pipe(map(() => this.form.getRawValue())));

  /** Человек нажал кнопку, а проверка названия ещё идёт. */
  private waiting = false;

  constructor() {
    effect(() => this.form.reset(this.issue() ?? this.draft() ?? EMPTY));
  }

  /** Отличается ли набранное от заявки. */
  hasChanges(): boolean {
    return Object.keys(changesOf(this.issue() ?? EMPTY, this.form.getRawValue())).length > 0;
  }

  /** Ставит ошибки сервера к полям. Возвращает тексты, для которых на форме нет места. */
  refuse(errors: FieldErrors): string[] {
    const homeless: string[] = [];
    for (const [field, texts] of Object.entries(errors)) {
      if (field === 'title' || field === 'description') this.form.controls[field].setErrors({ server: texts.join(' ') });
      else homeless.push(...texts);
    }
    // Сейчас поля ещё выключены, а выключенное поле фокус не примет.
    afterNextRender(() => this.focusFirstProblem(), { injector: this.injector });
    return homeless;
  }

  /** Ошибка поля словами. До первого ухода из поля молчим: человек ещё печатает. */
  protected problem(field: 'title' | 'description'): string {
    const control = this.form.controls[field];
    if (!control.touched) return '';
    return textOf(control.errors) || (field === 'description' ? textOf(this.form.errors) : '');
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
