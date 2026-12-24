import { Component, inject, Injectable, input, signal } from '@angular/core';
import { type CanActivateFn, type ResolveFn, Router, RouterLink, RouterLinkActive, RouterOutlet, type Routes } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class Visitor {
  readonly hasCard = signal(false);
}

/** Без читательского билета — на страницу правил. */
export const withCard: CanActivateFn = () => inject(Visitor).hasCard() || inject(Router).createUrlTree(['/library/rules'], { queryParams: { need: 'card' } });

/** Список готовят до показа страницы. */
export const booksResolver: ResolveFn<string[]> = async () => {
  await new Promise(done => setTimeout(done, 700));
  return ['Сети', 'Алгоритмы'];
};

@Component({
  selector: 'library-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <h2>Библиотека, рамка создана в {{ createdAt }}</h2>
    <p>
      <a routerLink="books" routerLinkActive="active">Книги</a>
      <a routerLink="rules" routerLinkActive="active">Правила</a>
      <a routerLink="archive" routerLinkActive="active">Архив</a>
    </p>
    <router-outlet />
  `,
  styles: `a { margin-right: 16px; } .active { font-weight: 700; }`,
})
export class LibraryLayout {
  protected readonly createdAt = new Date().toLocaleTimeString('ru-RU');
}

@Component({ selector: 'books-page', template: `<p>{{ books().join(', ') }}</p>` })
export class BooksPage {
  /** Приходит из resolve, а не из адреса. */
  readonly books = input.required<string[]>();
}

@Component({
  selector: 'rules-page',
  template: `
    @if (need() === 'card') {
      <p>Для архива нужен читательский билет.</p>
    }
    <label><input type="checkbox" #card [checked]="visitor.hasCard()" (change)="visitor.hasCard.set(card.checked)" /> Билет есть</label>
  `,
})
export class RulesPage {
  readonly need = input<string>();
  protected readonly visitor = inject(Visitor);
}

export const exampleRoutes: Routes = [
  {
    path: 'library',
    title: 'Библиотека',
    component: LibraryLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'rules' },
      { path: 'books', component: BooksPage, resolve: { books: booksResolver } },
      { path: 'rules', component: RulesPage },
      { path: 'archive', canActivate: [withCard], loadComponent: () => import('./archive-page').then(file => file.ArchivePage) },
    ],
  },
];
