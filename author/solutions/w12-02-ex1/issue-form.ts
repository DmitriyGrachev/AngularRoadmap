import { Component, computed, ElementRef, inject, output, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormGroupDirective, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import type { ErrorStateMatcher } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { type IssueDraft, type IssuePriority, PRIORITIES } from './models';
import { highNeedsDetails, trimmedLength } from './rules';
import { textOf } from './texts';

@Component({
  selector: 'issue-form',
  imports: [MatButtonModule, MatIconModule, MatInputModule, MatSelectModule, ReactiveFormsModule],
  templateUrl: './issue-form.html',
  styleUrl: './issue-form.scss',
})
export class IssueForm {
  readonly saved = output<IssueDraft>();
  protected readonly priorities = PRIORITIES;
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly directive = viewChild.required(FormGroupDirective);

  protected readonly form = this.builder.group({
    title: this.builder.control('', trimmedLength(3, 120)),
    description: this.builder.control('', trimmedLength(0, 2000)),
    priority: this.builder.control<IssuePriority>('MEDIUM'),
  }, { validators: highNeedsDetails });

  private readonly changes = toSignal(this.form.valueChanges);
  /** Набранное сейчас. */
  protected readonly value = computed(() => { this.changes(); return this.form.getRawValue(); });

  /** Когда поле «Описание» красное. Правило двух полей ставит ошибку на группу, о ней Material сам не узнает. */
  protected readonly descriptionState: ErrorStateMatcher = {
    isErrorState: (control, form) => Boolean(control && (control.touched || form?.submitted) && (control.invalid || this.form.errors)),
  };

  /** Текст ошибки. Показывать ли его, решает поле. */
  protected problem(field: 'title' | 'description'): string {
    return textOf(this.form.controls[field].errors) || (field === 'description' ? textOf(this.form.errors) : '');
  }

  protected submit(): void {
    if (this.form.invalid) { this.focus(this.form.controls.title.invalid ? 'title' : 'description'); return; }
    const { title, description, priority } = this.form.getRawValue();
    this.saved.emit({ title: title.trim(), description, priority });
    // form.reset() оставил бы отметку «отправлена», и пустая форма сразу стала бы красной.
    this.directive().resetForm();
  }

  private focus(id: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
  }
}
