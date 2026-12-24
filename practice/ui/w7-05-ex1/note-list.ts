import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { Note } from './notes';

/** Список заметок. OnPush здесь правильный: причина жалоб не в нём. */
@Component({
  selector: 'note-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul>
      @for (note of notes(); track note.id) {
        <li>{{ note.text }}</li>
      } @empty {
        <li class="empty">Заметок пока нет</li>
      }
    </ul>
  `,
})
export class NoteList {
  readonly notes = input.required<readonly Note[]>();
}
