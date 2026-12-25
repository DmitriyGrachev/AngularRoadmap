import { Component, computed, input } from '@angular/core';
import { explain } from './explain';
import type { SaveQueue } from './save-queue';

/** Что с сохранением. Абзац есть всегда: иначе программа чтения не заметит нового текста, а нажатая кнопка унесёт с собой фокус. */
@Component({
  selector: 'app-save-mark',
  template: `
    <p #mark class="save-state" role="status" tabindex="-1" [class.problem]="failed()">
      {{ text() }}
      @if (failed()) {
        <button type="button" class="secondary save-again" [attr.aria-label]="'Повторить: ' + id()" (click)="queue().retry(id()); mark.focus()">Повторить</button>
        <button type="button" class="secondary save-undo" [attr.aria-label]="restore() + ': ' + id()" (click)="queue().undo(id()); mark.focus()">{{ restore() }}</button>
      }
    </p>
  `,
})
export class SaveMark {
  readonly id = input.required<string>();
  readonly queue = input.required<SaveQueue>();
  /** Что случилось, если сами не справимся: «Статус не сохранён.» */
  readonly trouble = input.required<string>();
  /** И что можно сделать: «Вернуть прежний статус». */
  readonly restore = input.required<string>();
  private readonly state = computed(() => this.queue().states().get(this.id()));
  protected readonly failed = computed(() => this.state()?.kind === 'failed');

  protected readonly text = computed(() => {
    const state = this.state();
    switch (state?.kind) {
      case 'saving': return 'Сохраняем…';
      case 'retrying': return 'Сервер не отвечает, повторим сами.';
      case 'failed': return `${this.trouble()} ${explain(state.error)}`;
      default: return '';
    }
  });
}
