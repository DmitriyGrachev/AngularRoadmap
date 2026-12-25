import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Saved } from './saved';
import { SavedIssue } from './saved-issue';
import { SavedIssues } from './saved-issues';
import { Star } from './star';

/** Нажатая кнопка часто исчезает вместе со строкой. Фокус уходит к соседу или в заголовок, а не в начало страницы. */
@Component({
  selector: 'app-saved-page',
  imports: [RouterLink, SavedIssue, Star],
  providers: [SavedIssues],
  template: `
    <h1 #title tabindex="-1">Избранное</h1>
    @let rows = list.rows();
    @let failed = list.failed().length;
    @let retryable = list.retryable();
    @let gone = list.gone();
    @if (rows.length) {
      <p class="result" role="status">{{ list.left() ? 'Загружаем заявки…' : failed ? 'Не загрузились заявки: ' + failed : 'Все заявки загружены' }}</p>
      @if (list.left()) { <progress class="progress" aria-label="Загружено заявок" [max]="rows.length" [value]="rows.length - list.left()"></progress> }
      <p class="tools">
        @if (retryable.length) { <button type="button" class="secondary retry-all" (click)="list.retry(...retryable); title.focus()">Повторить неудачные: {{ retryable.length }}</button> }
        @if (gone.length) { <button type="button" class="secondary clean" (click)="saved.remove(...gone); title.focus()">Убрать удалённые: {{ gone.length }}</button> }
      </p>
    }
    @for (row of rows; track row.id) {
      <div class="saved-item">
        <app-saved-issue [id]="row.id" [state]="row.state" (retry)="list.retry(row.id); star.focus()" />
        <app-star #star [id]="row.id" (pressed)="title.focus()" />
      </div>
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
  protected readonly list = inject(SavedIssues);
}
