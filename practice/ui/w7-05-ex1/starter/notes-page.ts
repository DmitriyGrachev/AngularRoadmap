import { Component, signal } from '@angular/core';
import { NoteList } from './note-list';
import { LIMIT, saveNote, type Note } from './notes';

@Component({
  selector: 'notes-page',
  imports: [NoteList],
  template: `
    <label>Новая заметка <textarea #field [value]="text()" (input)="text.set(field.value)"></textarea></label>
    <p class="left">Осталось знаков: {{ left }}</p>
    <button type="button" class="add" (click)="add()">Добавить</button>
    <p class="status" role="status">{{ status }}</p>
    <note-list [notes]="notes" />
  `,
})
export class NotesPage {
  readonly text = signal('');
  notes: Note[] = [];
  status = '';
  left = LIMIT - this.text().length;

  async add(): Promise<void> {
    const text = this.text().trim();
    if (!text) return;
    this.text.set('');
    this.status = 'Сохраняем…';
    const note = await saveNote(text);
    this.notes.push(note);
    this.status = 'Сохранено';
  }
}
