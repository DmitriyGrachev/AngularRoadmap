import { Component, DestroyRef, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import { CreationKeys } from './creation-key';
import type { NewIssue } from './issue';
import { IssueApi } from './issue-api';
import { IssueForm } from './issue-form';
import { outcomeUnknown, type Problem, problemOf } from './problem';

interface Failure { readonly text: string; readonly code: string | null }

@Component({
  selector: 'new-issue',
  imports: [IssueForm],
  template: `
    <issue-form [saving]="saving()" (submitted)="create($event)" />
    <p class="state" role="status">{{ state() }}</p>
    @if (failure(); as failure) {
      <div class="failed" role="alert">
        <p>{{ failure.text }}</p>
        @if (failure.code) { <p class="code">Код обращения: {{ failure.code }}</p> }
      </div>
    }
  `,
})
export class NewIssuePage {
  private readonly api = inject(IssueApi);
  private readonly destroyRef = inject(DestroyRef);
  private readonly keys = new CreationKeys();
  private readonly form = viewChild.required(IssueForm);
  protected readonly saving = signal(false);
  protected readonly state = signal('');
  protected readonly failure = signal<Failure | null>(null);

  protected create(draft: NewIssue): void {
    if (this.saving()) return;
    this.saving.set(true);
    this.state.set('Создаём…');
    this.failure.set(null);
    this.api.create(draft, this.keys.for(draft)).pipe(finalize(() => this.saving.set(false)), takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ id }) => {
        this.keys.done();
        this.form().clear();
        this.state.set(`Создана заявка ${id}.`);
      },
      error: (error: unknown) => {
        this.state.set('');
        this.failure.set(this.explain(problemOf(error)));
      },
    });
  }

  private explain(problem: Problem): Failure {
    // Отказ по договору понятен сам. Номер нужен там, где разбираться будут по журналу.
    const code = problem.kind === 'unclear' ? problem.requestId : null;
    if (outcomeUnknown(problem)) return { text: 'Не удалось узнать, создана ли заявка. Нажмите «Создать» ещё раз: вторая не появится.', code };
    if (problem.kind !== 'invalid') return { text: problem.text, code };
    const homeless = this.form().refuse(problem.fields), marked = Object.values(problem.fields).flat().length > homeless.length;
    return { text: [...homeless, ...(marked || !homeless.length ? ['Проверьте отмеченные поля.'] : [])].join(' '), code };
  }
}
