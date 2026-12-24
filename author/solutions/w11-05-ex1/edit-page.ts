import { Component, DestroyRef, inject, input, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';
import { changesOf } from './changes';
import { type Failure, failureOf } from './failure';
import { fieldErrorsOf } from './field-errors';
import { IssueForm } from './issue-form';
import { Issues } from './issues';
import { toLoadState } from './load-state';
import type { Issue, IssueDraft } from './models';

@Component({
  selector: 'edit-page',
  imports: [IssueForm],
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
  template: `
    <h1>Правка заявки {{ id() }}</h1>

    @let current = state();
    @switch (current.kind) {
      @case ('loading') { <p class="loading" role="status">Загружаем заявку…</p> }
      @case ('failed') { <p class="failed" role="alert">{{ current.message }}</p> }
      @case ('ready') {
        <fieldset [disabled]="saving()" (input)="unchanged.set(false)">
          <issue-form [issue]="current.value" (saved)="save(current.value, $event)" />
        </fieldset>
      }
    }

    @if (saving()) { <p class="saving" role="status">Сохраняем…</p> }
    @if (unchanged()) { <p class="unchanged" role="status">Изменений нет, сохранять нечего.</p> }
    @if (failure(); as failure) {
      <p class="failed" role="alert">
        {{ failure.kind === 'refused' ? failure.text : 'Не удалось узнать, сохранены ли изменения. Нажмите «Сохранить» ещё раз: повтор безопасен.' }}
      </p>
    }
  `,
})
export class EditPage {
  private readonly issues = inject(Issues);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly form = viewChild(IssueForm);

  /** Приходит из адреса /issues/:id/edit */
  readonly id = input.required<string>();
  protected readonly state = toSignal(
    toObservable(this.id).pipe(switchMap(id => this.issues.find(id).pipe(toLoadState))),
    { initialValue: { kind: 'loading' as const } },
  );
  protected readonly saving = signal(false);
  protected readonly unchanged = signal(false);
  protected readonly failure = signal<Failure | null>(null);

  /** Спрашивает unsavedChanges перед уходом. */
  hasChanges(): boolean {
    // Отправленное — уже не «несохранённое»: иначе вопрос выскочит и после успешной записи.
    return !this.saving() && (this.form()?.hasChanges() ?? false);
  }

  /** Закрытие вкладки и F5 идут мимо Router. Вопрос покажет сам браузер. */
  protected beforeUnload(event: Event): void {
    if (this.hasChanges()) event.preventDefault();
  }

  protected save(issue: Issue, draft: IssueDraft): void {
    if (this.saving()) return;
    const changes = changesOf(issue, draft), nothing = Object.keys(changes).length === 0;
    this.failure.set(null);
    this.unchanged.set(nothing);
    if (nothing) return;

    this.saving.set(true);
    this.issues.update(issue.id, changes).subscribe({
      next: () => { if (!this.destroyRef.destroyed) void this.router.navigate(['/issues', issue.id], { replaceUrl: true }); },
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
