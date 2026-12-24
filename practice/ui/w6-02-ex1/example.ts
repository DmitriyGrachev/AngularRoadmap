import { Component, signal } from '@angular/core';

interface Book {
  id: string;
  name: string;
}

const BOOKS: readonly Book[] = [
  { id: 'b1', name: 'Алгоритмы' },
  { id: 'b2', name: 'Сети' },
];

@Component({
  selector: 'book-list',
  template: `
    <h2>Книги</h2>
    @if (books().length > 0) {
      <ul>
        @for (book of books(); track book.id) {
          <li>
            <button type="button" (click)="chosen.set(book.name)">{{ book.name }}</button>
          </li>
        }
      </ul>
    } @else {
      <p>Книг пока нет</p>
    }
    <p>Выбрано: {{ chosen() ?? 'ничего' }}</p>
    <button type="button" [disabled]="books().length === 0" (click)="books.set([])">Очистить</button>
  `,
})
export class BookList {
  readonly books = signal(BOOKS);
  readonly chosen = signal<string | null>(null);
}
