import { Component, inject, signal, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { changesOf } from './parts/changes';
import { failureOf } from './parts/failure';
import { fieldErrorsOf } from './parts/field-errors';
import { IssueForm } from './parts/issue-form';
import { Issues } from './parts/issues';
import type { Issue, IssueDraft } from './parts/models';
import { Questions } from './parts/questions';

/** Окно с формой: новая заявка или правка. Само отправляет запрос и закрывается только после успеха. */
@Component({
  selector: 'issue-dialog',
  imports: [IssueForm, MatButtonModule, MatDialogModule, MatProgressBarModule],
  templateUrl: './issue-dialog.html',
})
export class IssueDialog {
  private readonly issues = inject(Issues);
  private readonly questions = inject(Questions);
  private readonly ref = inject<MatDialogRef<IssueDialog, Issue>>(MatDialogRef);
  private readonly form = viewChild.required(IssueForm);

  /** Заявка, которую правят. null — создают новую. */
  protected readonly issue = inject<Issue | null>(MAT_DIALOG_DATA);
  protected readonly saving = signal(false);
  protected readonly failure = signal('');
  private finished = false;

  /** Окно спрашивают перед любым закрытием: «Отмена», Escape, нажатие мимо, close из кода. */
  mayClose(): boolean {
    if (this.finished) return true;
    return !this.saving() && (!this.form().hasChanges() || this.questions.leave());
  }

  protected save(draft: IssueDraft): void {
    // Кнопка с disabledInteractive принимает нажатия, поэтому решает флаг.
    if (this.saving()) return;
    if (this.issue && !this.form().hasChanges()) { this.ref.close(); return; }

    this.saving.set(true);
    this.failure.set('');
    const request = this.issue ? this.issues.update(this.issue.id, changesOf(this.issue, draft)) : this.issues.create(draft);
    request.subscribe({
      next: saved => { this.finished = true; this.ref.close(saved); },
      error: (error: unknown) => this.explain(error),
    });
  }

  private explain(error: unknown): void {
    this.saving.set(false);
    const errors = fieldErrorsOf(error);
    if (Object.keys(errors).length > 0) { this.failure.set(this.form().refuse(errors).join(' ')); return; }
    const failure = failureOf(error);
    if (failure.kind === 'refused') this.failure.set(failure.text);
    else this.failure.set(this.issue ? 'Не удалось узнать, сохранены ли изменения. Повторите: это безопасно.' : 'Не удалось узнать, создана ли заявка. Найдите её в списке, прежде чем отправлять ещё раз.');
  }
}
