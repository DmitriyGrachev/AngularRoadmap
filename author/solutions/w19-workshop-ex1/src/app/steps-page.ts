import { Component, computed, DestroyRef, inject, input, linkedSignal, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { scan, switchMap } from 'rxjs';
import { currentOf } from './conflict';
import { advance, type Editing, OPENING } from './editing';
import { type Failure, failureOf } from './failure';
import { fieldErrorsOf } from './field-errors';
import { planSchema } from './issue.schema';
import { IssueService } from './issue.service';
import type { Plan, StepDraft } from './models';
import { samePlan } from './steps';
import { StepsEditor } from './steps-editor';

const START: Editing<Plan> = OPENING;

/** План работ по заявке. После сохранения остаётся открытым: план правят подолгу. */
@Component({
  selector: 'app-steps-page',
  imports: [RouterLink, StepsEditor],
  templateUrl: './steps-page.html',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class StepsPage {
  /** Из адреса /issues/:id/steps. */
  readonly id = input.required<string>();

  private readonly service = inject(IssueService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly editor = viewChild(StepsEditor);

  protected readonly attempt = signal(0);
  private readonly editing = toSignal(
    toObservable(computed(() => ({ id: this.id(), attempt: this.attempt() }))).pipe(
      switchMap(({ id }) => this.service.watchSteps(id).pipe(scan(advance<Plan>, START))),
    ),
    { initialValue: START },
  );
  protected readonly state = computed(() => this.editing().state);
  /** Из чего собраны строки: то, с чем открылась страница, или то, что взяли взамен. */
  protected readonly opened = linkedSignal(() => { const state = this.state(); return 'value' in state ? state.value : null; });
  /** План, который подтвердил сервер. После сохранения новый, а строки прежние. */
  protected readonly confirmed = linkedSignal(() => this.opened());
  /** Последнее, что известно о сервере: из события или из отказа. */
  private readonly latest = linkedSignal(() => this.editing().latest);
  /** План изменил кто-то другой. Пока идёт своя запись, судить рано: событие о ней приходит раньше ответа. */
  protected readonly changedByOthers = computed(() => {
    const confirmed = this.confirmed(), latest = this.latest();
    return !this.saving() && confirmed !== null && latest !== null && !samePlan(confirmed.items, latest.items);
  });

  protected readonly saving = signal(false);
  protected readonly failure = signal<Failure | null>(null);

  /** Спрашивает unsavedChanges. Пока сервер не подтвердил, это несохранённое. */
  hasChanges(): boolean {
    return this.editor()?.hasChanges() ?? false;
  }

  /** Закрытие вкладки и F5 идут мимо Router. */
  protected beforeUnload(event: Event): void {
    if (this.hasChanges()) event.preventDefault();
  }

  protected take(): void {
    this.opened.set(this.latest());
    this.failure.set(null);
  }

  protected save(steps: readonly StepDraft[]): void {
    // О чужой правке человек уже знает из .changed: он решил оставить свой план, и заменяем мы самый новый.
    const known = this.latest() ?? this.confirmed();
    if (this.saving() || !known) return;
    const ids = new Set(known.items.map(({ id }) => id));
    // Шаг, который коллега удалил, вернётся новым: прежнего номера на сервере больше нет.
    const items = steps.map(step => step.id !== null && !ids.has(step.id) ? { ...step, id: null } : step);
    this.saving.set(true);
    this.failure.set(null);
    // Запись не отменяем при уходе со страницы: сервер мог уже начать её выполнять.
    this.service.saveSteps(this.id(), { version: known.version, items }).subscribe({
      next: saved => { this.saving.set(false); this.latest.set(saved); this.confirmed.set(saved); this.editor()?.accept(saved.items); },
      error: (error: unknown) => { if (!this.destroyRef.destroyed) this.explain(error); },
    });
  }

  private explain(error: unknown): void {
    this.saving.set(false);
    const current = currentOf(error, planSchema);
    if (current) this.latest.set(current);
    const errors = fieldErrorsOf(error);
    if (Object.keys(errors).length === 0) { this.failure.set(failureOf(error)); return; }
    const { placed, homeless } = this.editor()?.refuse(errors) ?? { placed: 0, homeless: [] };
    const texts = [...homeless, ...(placed ? ['Проверьте отмеченные поля.'] : [])];
    this.failure.set({ kind: 'refused', text: texts.join(' ') || 'Пока сервер отвечал, строки изменились. Сохраните ещё раз.' });
  }
}
