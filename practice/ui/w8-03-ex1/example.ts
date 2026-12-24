import { Component, computed, inject, input } from '@angular/core';
import { ActivatedRoute, RouterLink, RouterLinkActive, type Routes } from '@angular/router';

const BOOKS = ['Сети', 'Алгоритмы', 'Базы данных'];

@Component({
  selector: 'books-page',
  imports: [RouterLink],
  template: `
    <h2>Книги</h2>
    @for (book of books; track book) {
      <p><a [routerLink]="['/books', $index + 1]">{{ book }}</a></p>
    }
  `,
})
export class BooksPage {
  protected readonly books = BOOKS;
}

@Component({
  selector: 'book-page',
  imports: [RouterLink, RouterLinkActive],
  template: `
    <h2>{{ title() }}</h2>
    <p>Номер из входа: {{ id() }}. Номер из snapshot: {{ first }}</p>
    @for (book of books; track book) {
      <a [routerLink]="['/books', $index + 1]" routerLinkActive="active" ariaCurrentWhenActive="page">{{ $index + 1 }}</a>&ngsp;
    }
    <a routerLink="/books">Все книги</a>
  `,
  styles: `.active { font-weight: 700; text-decoration: none; }`,
})
export class BookPage {
  /** Часть адреса «:id» приходит во вход с тем же именем. */
  readonly id = input.required<string>();
  protected readonly title = computed(() => BOOKS[Number(this.id()) - 1] ?? 'Такой книги нет');
  /** Нарочно: прочитано один раз, при создании компонента. */
  protected readonly first = inject(ActivatedRoute).snapshot.paramMap.get('id');
  protected readonly books = BOOKS;
}

export const exampleRoutes: Routes = [
  { path: 'books', component: BooksPage, title: 'Книги' },
  { path: 'books/:id', component: BookPage, title: 'Книга' },
];
