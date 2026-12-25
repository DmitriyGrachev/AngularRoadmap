import { Component, computed, inject, input } from '@angular/core';
import { explain } from './explain';
import { IssueAutosave } from './issue-autosave';

/** Что с сохранением статуса. Абзац есть всегда: иначе программа чтения не заметит нового текста, а нажатая кнопка унесёт с собой фокус. */
@Component({
  selector: 'app-save-mark',
  template: `
    <p #mark class="save-state" role="status" tabindex="-1" [class.problem]="failed()">
      {{ text() }}
      @if (failed()) {
        <button type="button" class="secondary save-again" [attr.aria-label]="'Повторить: ' + id()" (click)="autosave.retry(id()); mark.focus()">Повторить</button>
        <button type="button" class="secondary save-undo" [attr.aria-label]="'Вернуть прежний статус: ' + id()" (click)="autosave.undo(id()); mark.focus()">Вернуть прежний</button>
      }
    </p>
  `,
})
export class SaveMark {
  readonly id = input.required<string>();
  protected readonly autosave = inject(IssueAutosave);
  private readonly state = computed(() => this.autosave.states().get(this.id()));
  protected readonly failed = computed(() => this.state()?.kind === 'failed');

  protected readonly text = computed(() => {
    const state = this.state();
    switch (state?.kind) {
      case 'saving': return 'Сохраняем…';
      case 'retrying': return 'Сервер не отвечает, повторим сами.';
      case 'failed': return `Статус не сохранён. ${explain(state.error)}`;
      default: return '';
    }
  });
}
