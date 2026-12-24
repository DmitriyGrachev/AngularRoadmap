import { DatePipe } from '@angular/common';
import { Component, input, output, signal } from '@angular/core';

interface Book {
  id: string;
  title: string;
  publishedAt: string;
}

/** Ребёнок: показывает книгу и сообщает о намерении. */
@Component({
  selector: 'book-tile',
  imports: [DatePipe],
  template: `
    <h3>{{ book().title }}</h3>
    <p>Вышла {{ book().publishedAt | date: 'dd.MM.yyyy' : 'UTC' }}</p>
    <button type="button" [disabled]="taken()" (click)="requested.emit(book().id)">Взять</button>
  `,
})
export class BookTile {
  readonly book = input.required<Book>();
  readonly taken = input(false);
  readonly requested = output<string>();
}

/** Родитель: владеет данными и решает. */
@Component({
  selector: 'book-shelf',
  imports: [BookTile],
  template: `
    @for (book of books; track book.id) {
      <book-tile [book]="book" [taken]="takenId() === book.id" (requested)="take($event)" />
    }
    <p>{{ message() }}</p>
  `,
})
export class BookShelf {
  readonly books: readonly Book[] = [
    { id: 'b1', title: 'Алгоритмы', publishedAt: '2026-03-14T00:00:00Z' },
    { id: 'b2', title: 'Сети', publishedAt: '2026-10-20T00:00:00Z' },
  ];
  readonly takenId = signal<string | null>(null);
  readonly message = signal('Возьмите книгу');

  take(id: string): void {
    if (this.takenId() !== null) {
      this.message.set('Сначала верните ' + this.takenId());
      return;
    }
    this.takenId.set(id);
    this.message.set('Выдана ' + id);
  }
}
