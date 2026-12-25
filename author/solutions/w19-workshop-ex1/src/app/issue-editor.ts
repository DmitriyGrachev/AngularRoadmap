import { Component, computed, DestroyRef, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { of, scan, switchMap } from 'rxjs';
import { changesOf } from './changes';
import { ATTEMPTS, currentOf } from './conflict';
import { CreationKeys } from './creation-key';
import { Drafts } from './drafts';
import { advance, type Editing, OPENING } from './editing';
import { type Failure, failureOf } from './failure';
import { fieldErrorsOf } from './field-errors';
import { IssueForm } from './issue-form';
import { issueSchema } from './issue.schema';
import { IssueService } from './issue.service';
import type { Issue, IssueDraft } from './models';

const START: Editing<Issue> = OPENING;
/** Загружать нечего: заявки ещё нет. */
const NEW: Editing<Issue> = { state: { kind: 'ready', value: null }, latest: null };

/** Одна страница для /issues/new и /issues/:id/edit. Различаются только источник полей и запрос. О полях знает форма, о запросах — страница. */
@Component({
  selector: 'app-issue-editor',
  imports: [IssueForm, RouterLink],
  templateUrl: './issue-editor.html',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class IssueEditor {
  /** Из адреса /issues/:id/edit. У новой заявки номера нет. */
  readonly id = input<string>();

  private readonly service = inject(IssueService);
  private readonly drafts = inject(Drafts);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly keys = new CreationKeys();
  private readonly form = viewChild(IssueForm);

  protected readonly attempt = signal(0);
  private readonly editing = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => id === undefined ? of(NEW) : this.service.watch(id).pipe(scan(advance<Issue>, START))),
    ),
    { initialValue: START },
  );
  protected readonly state = computed(() => this.editing().state);
  /** Заявка, с которой открылась форма. Дальше форма следит за ней сама. */
  protected readonly opened = computed(() => { const state = this.state(); return 'value' in state ? state.value : null; });

  /** Черновик, с которого началась страница. */
  private readonly restored = signal(this.drafts.read());
  protected readonly draft = computed(() => this.id() === undefined ? this.restored() : null);

  protected readonly saving = signal(false);
  protected readonly unchanged = signal(false);
  protected readonly failure = signal<Failure | null>(null);

  constructor() {
    effect(() => {
      const { latest } = this.editing(), form = this.form();
      // Пока идёт своя запись, судить рано: событие о ней приходит раньше ответа.
      if (!latest || !form || this.saving()) return;
      untracked(() => {
        const base = form.base();
        // Меньшая версия — опоздавший ответ.
        if (base && latest.version > base.version) form.take(latest);
      });
    });
  }

  /** Спрашивает unsavedChanges. Новую заявку хранит черновик, поэтому терять можно только правку. Пока сервер не подтвердил, она не сохранена. */
  hasChanges(): boolean {
    return this.id() !== undefined && (this.form()?.hasChanges() ?? false);
  }

  /** Закрытие вкладки и F5 идут мимо Router. */
  protected beforeUnload(event: Event): void {
    if (this.hasChanges()) event.preventDefault();
  }

  protected keep(draft: IssueDraft): void {
    if (this.id() === undefined) this.drafts.write(draft);
  }

  protected startOver(): void {
    this.drafts.clear();
    this.restored.set(null);
  }

  protected save(draft: IssueDraft): void {
    if (this.saving()) return;
    const nothing = this.id() !== undefined && !this.form()?.hasChanges();
    this.failure.set(null);
    this.unchanged.set(nothing);
    if (!nothing) this.send(draft, ATTEMPTS);
  }

  private send(draft: IssueDraft, attempts: number): void {
    const before = this.form()?.base() ?? null;
    this.saving.set(true);
    // Запись не отменяем при уходе со страницы: сервер мог уже начать её выполнять.
    (before ? this.service.update(before, changesOf(before, draft)) : this.service.create(draft, this.keys.for(draft))).subscribe({
      next: issue => {
        if (!before) this.drafts.clear();
        this.finish(issue);
      },
      error: (error: unknown) => { if (!this.destroyRef.destroyed) this.explain(error, attempts); },
    });
  }

  private finish(issue: Issue): void {
    if (this.destroyRef.destroyed) return;
    // Набранное записано: уходим без вопроса.
    if (this.id() !== undefined) this.form()?.accept(issue);
    void this.router.navigate(['/issues', issue.id], { replaceUrl: true, queryParamsHandling: 'preserve' });
  }

  private explain(error: unknown, attempts: number): void {
    const form = this.form(), current = currentOf(error, issueSchema);
    if (form && current) { this.reconcile(form, current, attempts); return; }
    this.saving.set(false);
    const errors = fieldErrorsOf(error);
    if (Object.keys(errors).length === 0) { this.failure.set(failureOf(error)); form?.focusSubmit(); return; }
    const homeless = form?.refuse(errors) ?? [];
    if (homeless.length > 0) this.failure.set({ kind: 'refused', text: homeless.join(' ') });
  }

  /** Пока человек правил, заявку изменили. Спорить не о чем — соединяем и отправляем сами. */
  private reconcile(form: IssueForm, current: Issue, attempts: number): void {
    form.take(current);
    if (form.disputed().length > 0) {
      this.saving.set(false);
      form.askToDecide();
    } else if (!form.hasChanges()) this.finish(current); // Коллега записал ровно то же самое.
    else if (attempts > 1) this.send(form.value(), attempts - 1);
    else {
      this.saving.set(false);
      this.failure.set({ kind: 'refused', text: 'Заявку прямо сейчас меняют другие. Попробуйте ещё раз.' });
      form.focusSubmit();
    }
  }
}
