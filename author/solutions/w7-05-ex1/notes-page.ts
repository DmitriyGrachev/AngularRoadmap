import { ChangeDetectionStrategy, Component, computed, effect, signal } from '@angular/core';
import { NoteList } from './note-list';
import { DRAFT_KEY, LIMIT, saveNote, type Note } from './notes';

@Component({
  selector: 'notes-page',
  imports: [NoteList],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <label>Новая заметка <textarea #field [value]="text()" (input)="text.set(field.value)"></textarea></label>
    <p class="left">Осталось знаков: {{ left() }}</p>
    <button type="button" class="add" (click)="add()">Добавить</button>
    <p class="status" role="status">{{ status() }}</p>
    <note-list [notes]="notes()" />
  `,
})
export class NotesPage {
  readonly text = signal(localStorage.getItem(DRAFT_KEY) ?? '');
  readonly notes = signal<readonly Note[]>([]);
  readonly status = signal('');
  readonly left = computed(() => LIMIT - this.text().length);

  constructor() {
    effect(() => localStorage.setItem(DRAFT_KEY, this.text()));
    effect(() => { document.title = `Заметки (${this.notes().length})`; });
  }

  async add(): Promise<void> {
    const text = this.text().trim();
    if (!text) return;
    this.text.set('');
    this.status.set('Сохраняем…');
    const note = await saveNote(text);
    this.notes.update(notes => [...notes, note]);
    this.status.set('Сохранено');
  }
}
