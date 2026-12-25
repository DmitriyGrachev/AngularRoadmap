import { Component, computed, DestroyRef, ElementRef, inject, Injector, input, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FIELD_NAMES, type Field, type Issue, PRIORITIES, PRIORITY_LABELS, type Priority } from './issue';
import { IssueApi } from './issue-api';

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

  /** Спорные поля и то, что в них записал коллега. */
  protected readonly disputes = computed((): readonly { field: Field; theirs: string }[] => {
    // TODO
    return [];
  });

  constructor() {
    // TODO: заявка пришла — первый раз или новая
  }

  protected save(): void {
    // TODO
  }

  protected choose(field: Field, side: 'mine' | 'theirs'): void {
    // TODO
  }
}
