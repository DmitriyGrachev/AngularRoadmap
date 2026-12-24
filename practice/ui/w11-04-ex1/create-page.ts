import { Component, DestroyRef, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { type Failure, failureOf } from './failure';
import { IssueForm } from './issue-form';
import { Issues } from './issues';
import type { IssueDraft } from './models';

@Component({
  selector: 'create-page',
  imports: [IssueForm, RouterLink],
  template: `
    <h1>Новая заявка</h1>
    <fieldset [disabled]="saving()">
      <issue-form (saved)="create($event)" />
    </fieldset>

    @if (saving()) { <p class="saving" role="status">Создаём заявку…</p> }
    @if (failure(); as failure) {
      @if (failure.kind === 'refused') {
        <p class="failed" role="alert">{{ failure.text }}</p>
      } @else {
        <p class="unknown" role="alert">
          Не удалось узнать, создана ли заявка.
          <a routerLink="/issues" [queryParams]="{ q: title() }" target="_blank">Найдите её в списке</a>, прежде чем отправлять ещё раз.
        </p>
      }
    }
  `,
})
export class CreatePage {
  private readonly issues = inject(Issues);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly saving = signal(false);
  protected readonly failure = signal<Failure | null>(null);
  /** Название последней отправленной заявки: по нему её ищут, если ответ не дошёл. */
  protected readonly title = signal('');

  protected create(draft: IssueDraft): void {
    // Флаг меняется сразу, а кнопка выключится только после перерисовки.
    if (this.saving()) return;
    this.saving.set(true);
    this.failure.set(null);
    this.title.set(draft.title);

    // Без takeUntilDestroyed: уход со страницы не должен обрывать запись.
    this.issues.create(draft).subscribe({
      // saving не снимаем: пока открывается следующая страница, форма ещё на экране.
      next: issue => { if (!this.destroyRef.destroyed) void this.router.navigate(['/issues', issue.id], { replaceUrl: true }); },
      // TODO: ошибки полей — к полям, остальное — в общее сообщение
      error: (error: unknown) => { this.saving.set(false); this.failure.set(failureOf(error)); },
    });
  }
}
