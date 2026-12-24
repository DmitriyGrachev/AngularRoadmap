import { Component, computed, signal } from '@angular/core';

interface Book {
  id: string;
  title: string;
  read: boolean;
}

@Component({
  selector: 'reading-list',
  template: `
    <h2>Прочитано {{ readCount() }} из {{ books().length }}</h2>
    <button type="button" [attr.aria-pressed]="onlyUnread()" (click)="toggle()">Только непрочитанные</button>
    <ul>
      @for (book of visible(); track book.id) {
        <li>
          {{ book.title }}
          <button type="button" [disabled]="book.read" (click)="markRead(book.id)">Прочитано</button>
        </li>
      } @empty {
        <li>Всё прочитано</li>
      }
    </ul>
  `,
})
export class ReadingList {
  // Исходное состояние: это меняет человек.
  readonly books = signal<readonly Book[]>([
    { id: 'b1', title: 'Сети', read: false },
    { id: 'b2', title: 'Алгоритмы', read: true },
    { id: 'b3', title: 'Базы данных', read: false },
  ]);
  readonly onlyUnread = signal(false);

  // Производное: это следует из исходного.
  readonly visible = computed(() => this.onlyUnread() ? this.books().filter(book => !book.read) : this.books());
  readonly readCount = computed(() => this.books().filter(book => book.read).length);

  toggle(): void {
    this.onlyUnread.update(value => !value);
  }

  markRead(id: string): void {
    this.books.update(books => books.map(book => book.id === id ? { ...book, read: true } : book));
  }
}
