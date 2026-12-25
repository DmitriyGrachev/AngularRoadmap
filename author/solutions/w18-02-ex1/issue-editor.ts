import { afterNextRender, Component, computed, DestroyRef, effect, ElementRef, inject, Injector, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { changesOf } from './changes';
import { type Draft, draftOf, FIELD_NAMES, type Field, FIELDS, type Issue, PRIORITIES, PRIORITY_LABELS, type Priority, readIssue } from './issue';
import { IssueApi } from './issue-api';
import { merge } from './merge';
import { problemOf } from './problem';

/** Столько раз подряд соединяем и отправляем сами. Дальше пусть решает человек. */
const ATTEMPTS = 3;

/** Правка заявки, которую в это же время могут править другие. */
@Component({
  selector: 'issue-editor',
  imports: [ReactiveFormsModule],
  templateUrl: './issue-editor.html',
})
export class IssueEditor {
  /** Заявка с сервера. Когда её изменил кто-то другой, страница передаёт новую. */
  readonly issue = input.required<Issue>();
  readonly saved = output<Issue>();

  protected readonly priorities = PRIORITIES;
  protected readonly priorityLabels = PRIORITY_LABELS;
  protected readonly names = FIELD_NAMES;
  private readonly api = inject(IssueApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly builder = inject(NonNullableFormBuilder);

  protected readonly form = this.builder.group({ title: '', description: '', priority: this.builder.control<Priority>('MEDIUM') });
  protected readonly saving = signal(false);
  protected readonly state = signal('');
  protected readonly news = signal('');
  protected readonly failure = signal('');

  /** Заявка, от которой отсчитаны правки: с её версией уйдёт запрос. */
  private readonly base = signal<Issue | null>(null);
  private readonly disputed = signal<readonly Field[]>([]);
  /** Спорные поля и то, что в них записал коллега. */
  protected readonly disputes = computed((): readonly { field: Field; theirs: string }[] => {
    const base = this.base();
    return base ? this.disputed().map(field => ({ field, theirs: field === 'priority' ? PRIORITY_LABELS[base.priority] : base[field] })) : [];
  });

  constructor() {
    effect(() => {
      const issue = this.issue();
      // Своя же правка возвращается событием раньше, чем ответ на неё. Пока ответа нет, чужим это не считаем.
      if (this.saving()) return;
      untracked(() => {
        const base = this.base();
        if (!base) this.start(issue);
        else if (issue.version > base.version) this.take(issue, draftOf(base));
      });
    });
  }

  protected save(): void {
    if (this.saving()) return;
    this.failure.set('');
    this.news.set('');
    if (this.disputed().length > 0) this.askToDecide();
    else if (this.hasChanges()) {
      this.saving.set(true);
      this.state.set('Сохраняем…');
      this.send(ATTEMPTS);
    } else this.state.set('Изменений нет.');
  }

  /** Моё уже стоит в поле, и пока шёл спор, его могли дописать. */
  protected choose(field: Field, side: 'mine' | 'theirs'): void {
    const base = this.base();
    if (base && side === 'theirs') this.form.setValue({ ...this.form.getRawValue(), [field]: base[field] });
    this.disputed.update(fields => fields.filter(other => other !== field));
    this.state.set('');
    this.focus('.keep-mine', '.save');
  }

  private start(issue: Issue): void {
    this.base.set(issue);
    this.form.setValue(draftOf(issue));
  }

  /** На сервере теперь theirs. since — то, с чего начались правки, которые сейчас в форме. */
  private take(theirs: Issue, since: Draft): void {
    const now = draftOf(theirs), { value, arrived, disputed } = merge(since, this.form.getRawValue(), now);
    this.base.set(theirs);
    this.form.setValue(value);
    // Нерешённый спор остаётся спором, даже если в этот раз коллега поля не трогал.
    this.disputed.update(old => FIELDS.filter(field => (disputed.includes(field) || old.includes(field)) && value[field] !== now[field]));
    if (arrived.length > 0) this.news.set(`Коллега изменил: ${arrived.map(field => FIELD_NAMES[field]).join(', ')}. Форма уже обновлена.`);
  }

  private send(attempts: number): void {
    const base = this.base();
    if (!base) return;
    const sent = this.form.getRawValue();
    this.api.change(base.id, { ...changesOf(base, sent), version: base.version }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: issue => this.accept(issue, sent),
      error: (error: unknown) => this.refuse(error, attempts),
    });
  }

  /** Пока шёл запрос, человек мог печатать дальше: начало его новых правок — то, что отправили. */
  private accept(issue: Issue, sent: Draft): void {
    this.base.set(issue);
    this.form.setValue(merge(sent, this.form.getRawValue(), draftOf(issue)).value);
    this.finish(this.hasChanges() ? 'Сохранено, кроме последних правок.' : 'Сохранено.');
    this.saved.emit(issue);
  }

  private refuse(error: unknown, attempts: number): void {
    const problem = problemOf(error), base = this.base(), current = problem.kind === 'conflict' ? readIssue(problem.current) : null;
    if (!base || !current) {
      this.finish('');
      this.failure.set(problem.text);
      return;
    }
    // Сервер сказал, что записано сейчас. Здесь номера не сравниваем: базу могли восстановить из копии.
    this.take(current, draftOf(base));
    if (this.disputed().length > 0) {
      this.saving.set(false);
      this.askToDecide();
    } else if (!this.hasChanges()) {
      // Коллега записал ровно то же самое.
      this.finish('Сохранено.');
      this.saved.emit(current);
    } else if (attempts > 1) this.send(attempts - 1);
    else {
      this.finish('');
      this.failure.set('Заявку прямо сейчас меняют другие. Попробуйте ещё раз.');
    }
  }

  private finish(state: string): void {
    this.saving.set(false);
    this.state.set(state);
  }

  private askToDecide(): void {
    this.state.set('Решите, чьи правки оставить.');
    this.focus('.keep-mine');
  }

  private hasChanges(): boolean {
    const base = this.base();
    return base !== null && Object.keys(changesOf(base, this.form.getRawValue())).length > 0;
  }

  /** Фокус — на первый из элементов, который найдётся после отрисовки. */
  private focus(...selectors: string[]): void {
    afterNextRender(() => selectors.map(selector => this.host.nativeElement.querySelector<HTMLElement>(selector)).find(Boolean)?.focus(), { injector: this.injector });
  }
}
