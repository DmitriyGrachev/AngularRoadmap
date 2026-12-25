import { Component, computed, DestroyRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { of, scan, switchMap } from 'rxjs';
import { changesOf } from './changes';
import { Drafts } from './drafts';
import { type Failure, failureOf } from './failure';
import { fieldErrorsOf } from './field-errors';
import { IssueForm } from './issue-form';
import { IssueService } from './issue.service';
import type { LiveState } from './load-state';
import type { Issue, IssueDraft } from './models';

/** Форма открывается один раз. Дальше сервер только сообщает, какой заявка стала. */
interface Editing { readonly state: LiveState<Issue | null>; readonly latest: Issue | null }
const OPENING: Editing = { state: { kind: 'loading' }, latest: null };
/** Загружать нечего: заявки ещё нет. */
const NEW: Editing = { state: { kind: 'ready', value: null }, latest: null };

function advance({ state, latest }: Editing, next: LiveState<Issue | null>): Editing {
  if (state.kind !== 'ready') return { state: next, latest: null };
  return { state, latest: ('value' in next ? next.value : null) ?? latest };
}

/** Одна страница для /issues/new и /issues/:id/edit. Различаются только источник полей и запрос. */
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
  private readonly form = viewChild(IssueForm);

  protected readonly attempt = signal(0);
  private readonly editing = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => id === undefined ? of(NEW) : this.service.watch(id).pipe(scan(advance, OPENING))),
    ),
    { initialValue: OPENING },
  );
  protected readonly state = computed(() => this.editing().state);
  /** Заявка, от которой считаются отличия: та, с которой открылась форма, или та, которую взяли взамен. */
  protected readonly before = linkedSignal(() => { const state = this.state(); return 'value' in state ? state.value : null; });
  /** Поля формы изменил кто-то другой. Пока идёт своя запись, судить рано: событие о ней приходит раньше ответа. */
  protected readonly changedByOthers = computed(() => {
    const before = this.before(), { latest } = this.editing();
    return !this.saving() && before !== null && latest !== null && Object.keys(changesOf(before, latest)).length > 0;
  });

  /** Черновик, с которого началась страница. */
  private readonly restored = signal(this.drafts.read());
  protected readonly draft = computed(() => this.id() === undefined ? this.restored() : null);

  protected readonly saving = signal(false);
  protected readonly unchanged = signal(false);
  protected readonly failure = signal<Failure | null>(null);
  /** По этому названию ищут заявку, если ответ не дошёл. */
  protected readonly sentTitle = signal('');

  /** Спрашивает unsavedChanges. Новую заявку хранит черновик, поэтому терять можно только правку. */
  hasChanges(): boolean {
    return this.id() !== undefined && !this.saving() && (this.form()?.hasChanges() ?? false);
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

  protected take(): void {
    this.before.set(this.editing().latest);
  }

  protected save(draft: IssueDraft): void {
    if (this.saving()) return;
    const before = this.before();
    const changes = before ? changesOf(before, draft) : draft, nothing = Object.keys(changes).length === 0;
    this.failure.set(null);
    this.unchanged.set(nothing);
    if (nothing) return;

    this.saving.set(true);
    this.sentTitle.set(draft.title);
    // Запись не отменяем при уходе со страницы: сервер мог уже начать её выполнять.
    (before ? this.service.update(before.id, changes) : this.service.create(draft)).subscribe({
      next: ({ id }) => {
        if (!before) this.drafts.clear();
        if (!this.destroyRef.destroyed) void this.router.navigate(['/issues', id], { replaceUrl: true, queryParamsHandling: 'preserve' });
      },
      error: (error: unknown) => { if (!this.destroyRef.destroyed) this.explain(error); },
    });
  }

  private explain(error: unknown): void {
    this.saving.set(false);
    const errors = fieldErrorsOf(error);
    if (Object.keys(errors).length === 0) { this.failure.set(failureOf(error)); return; }
    const homeless = this.form()?.refuse(errors) ?? [];
    if (homeless.length > 0) this.failure.set({ kind: 'refused', text: homeless.join(' ') });
  }
}
