import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, input, linkedSignal, output, untracked } from '@angular/core';
import { outputFromObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { filter, finalize, map, startWith, take } from 'rxjs';
import { changesOf } from './changes';
import type { FieldErrors } from './field-errors';
import { IssueService } from './issue.service';
import { merge } from './merge';
import { draftOf, type Field, FIELD_NAMES, FIELDS, type Issue, type IssueDraft, type IssuePriority, PRIORITIES, PRIORITY_LABELS } from './models';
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
  /** Заявка, с которой начинают правку. */
  readonly issue = input<Issue | null>(null);
  /** С чего начать новую. */
  readonly draft = input<IssueDraft | null>(null);
  readonly saved = output<IssueDraft>();

  /** Заявка на сервере, насколько нам известно. От неё считаем отличия, её версия уйдёт с правкой. */
  readonly base = linkedSignal(() => this.issue());
  /** Эти поля изменили и человек, и коллега. Кто прав, решает человек. */
  readonly disputed = linkedSignal<Issue | null, readonly Field[]>({ source: this.issue, computation: () => [] });
  protected readonly disputes = computed(() => {
    const base = this.base();
    return base ? this.disputed().map(field => ({ field, name: FIELD_NAMES[field], theirs: field === 'priority' ? PRIORITY_LABELS[base.priority] : base[field] })) : [];
  });
  protected readonly news = linkedSignal({ source: this.issue, computation: () => '' });

  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly form = this.builder.group({
    title: this.builder.control('', { validators: trimmedLength(3, 120), asyncValidators: titleFree(inject(IssueService), () => this.base() ?? undefined) }),
    description: this.builder.control('', trimmedLength(0, 2000)),
    priority: this.builder.control<IssuePriority>('MEDIUM'),
  }, { validators: highNeedsDetails });

  /** Набранное после каждой правки: из этого страница делает черновик. */
  readonly changed = outputFromObservable(this.form.valueChanges.pipe(map(() => this.form.getRawValue())));

  /** Человек нажал кнопку, а проверка названия ещё идёт. */
  private waiting = false;

  constructor() {
    effect(() => {
      const start = this.issue() ?? this.draft() ?? EMPTY;
      // reset запускает проверки полей, а проверка названия читает base. Без untracked каждая чужая правка стирала бы набранное.
      untracked(() => this.form.reset(start));
    });
  }

  value(): IssueDraft {
    return this.form.getRawValue();
  }

  /** Отличается ли набранное от заявки. */
  hasChanges(): boolean {
    return Object.keys(changesOf(this.base() ?? EMPTY, this.value())).length > 0;
  }

  /** На сервере теперь theirs. Нетронутые поля обновляем сами, о спорных спросим. */
  take(theirs: Issue): void {
    const now = draftOf(theirs), { value, arrived, disputed } = merge(draftOf(this.base() ?? EMPTY), this.value(), now);
    this.base.set(theirs);
    this.form.setValue(value);
    // Нерешённый спор остаётся спором, даже если в этот раз коллега поля не трогал.
    this.disputed.update(old => FIELDS.filter(field => (disputed.includes(field) || old.includes(field)) && value[field] !== now[field]));
    if (arrived.length > 0) this.news.set(`Коллега изменил: ${arrived.map(field => FIELD_NAMES[field]).join(', ')}. Форма уже обновлена.`);
  }

  /** Сервер записал то, что было в форме. */
  accept(issue: Issue): void {
    this.base.set(issue);
    this.form.setValue(draftOf(issue));
  }

  /** Просит решить спор: дальше без этого нельзя. */
  askToDecide(): void {
    this.focus('.keep-mine');
  }

  /** Отправить не вышло. Человек остаётся у кнопки, которую нажал. */
  focusSubmit(): void {
    this.focus('button[type=submit]');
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

  /** Моё уже стоит в поле, и пока шёл спор, его могли дописать. */
  protected choose(field: Field, side: 'mine' | 'theirs'): void {
    const base = this.base();
    if (base && side === 'theirs') this.form.patchValue({ [field]: base[field] });
    this.disputed.update(fields => fields.filter(other => other !== field));
    this.focus('.keep-mine', 'button[type=submit]');
  }

  protected submit(): void {
    if (this.waiting) return;
    this.news.set('');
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
      if (this.disputed().length > 0) { this.askToDecide(); return; }
      const { title, description, priority } = this.value();
      this.saved.emit({ title: title.trim(), description, priority });
    });
  }

  private focusFirstProblem(): void {
    const field = (['title', 'description'] as const).find(name => this.problem(name) !== '');
    this.host.nativeElement.querySelector<HTMLElement>(`#${field}`)?.focus();
  }

  /** Фокус — на первый из элементов, который найдётся после отрисовки. */
  private focus(...selectors: string[]): void {
    afterNextRender(() => selectors.map(selector => this.host.nativeElement.querySelector<HTMLElement>(selector)).find(Boolean)?.focus(), { injector: this.injector });
  }
}
