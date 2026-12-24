import { Component, computed, ElementRef, inject, output } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { type IssueDraft, type IssuePriority, PRIORITIES } from './models';
import { highNeedsDetails, trimmedLength } from './rules';
import { textOf } from './texts';

/** Рабочая форма без Material. Модель и правила менять не нужно. */
@Component({
  selector: 'issue-form',
  imports: [ReactiveFormsModule],
  templateUrl: './issue-form.html',
  styleUrl: './issue-form.scss',
})
export class IssueForm {
  readonly saved = output<IssueDraft>();
  protected readonly priorities = PRIORITIES;
  private readonly builder = inject(NonNullableFormBuilder);
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);

  protected readonly form = this.builder.group({
    title: this.builder.control('', trimmedLength(3, 120)),
    description: this.builder.control('', trimmedLength(0, 2000)),
    priority: this.builder.control<IssuePriority>('MEDIUM'),
  }, { validators: highNeedsDetails });

  private readonly changes = toSignal(this.form.valueChanges);
  /** Набранное сейчас. */
  protected readonly value = computed(() => { this.changes(); return this.form.getRawValue(); });

  protected problem(field: 'title' | 'description'): string {
    const control = this.form.controls[field];
    if (!control.touched) return '';
    return textOf(control.errors) || (field === 'description' ? textOf(this.form.errors) : '');
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) { this.focus(this.form.controls.title.invalid ? 'title' : 'description'); return; }
    const { title, description, priority } = this.form.getRawValue();
    this.saved.emit({ title: title.trim(), description, priority });
    this.form.reset();
  }

  private focus(id: string): void {
    this.host.nativeElement.querySelector<HTMLElement>(`#${id}`)?.focus();
  }
}
