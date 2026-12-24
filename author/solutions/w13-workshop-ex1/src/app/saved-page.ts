import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Saved } from './saved';
import { SavedIssue } from './saved-issue';
import { Star } from './star';

@Component({
  selector: 'app-saved-page',
  imports: [RouterLink, SavedIssue, Star],
  template: `
    <h1 #title tabindex="-1">Избранное</h1>
    @for (id of saved.ids(); track id) {
      <!-- Нажатая звёздочка исчезает вместе со строкой. Фокус уходит в заголовок, а не в начало страницы. -->
      <div class="saved-item"><app-saved-issue [id]="id" /> <app-star [id]="id" (pressed)="title.focus()" /></div>
    } @empty {
      <section class="empty">
        <h2>Здесь пока пусто</h2>
        <p>Отметьте нужные заявки звёздочкой в <a routerLink="/issues">списке</a>.</p>
      </section>
    }
  `,
})
export class SavedPage {
  protected readonly saved = inject(Saved);
}
