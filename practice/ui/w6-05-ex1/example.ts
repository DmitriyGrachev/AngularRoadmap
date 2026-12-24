import { Component, model, signal } from '@angular/core';

/** Звёзды: значение приходит от родителя и возвращается к нему. */
@Component({
  selector: 'rating-stars',
  template: `
    @for (star of stars; track star) {
      <button type="button" [class.on]="star <= value()" [attr.aria-label]="'Оценка ' + star" (click)="value.set(star)">★</button>
    }
  `,
  styles: `
    button { padding: 0 4px; border: 0; background: none; color: #b9c4ca; font-size: 1.6rem; cursor: pointer; }
    .on { color: #dc8600; }
  `,
})
export class RatingStars {
  readonly value = model(0);
  readonly stars = [1, 2, 3, 4, 5];
}

@Component({
  selector: 'review-form',
  imports: [RatingStars],
  template: `
    <rating-stars [(value)]="score" />
    @let percent = score() * 20;
    <div class="bar"><span [style.width.%]="percent"></span></div>
    @switch (score()) {
      @case (0) { <p>Поставьте оценку</p> }
      @case (5) { <p>Спасибо!</p> }
      @default { <p>Сейчас {{ percent }}%. Что улучшить?</p> }
    }
    <button type="button" (click)="score.set(0)">Сбросить</button>
  `,
  styles: `
    .bar { height: 8px; margin-block: 8px; border-radius: 4px; background: #dce3e6; }
    .bar span { display: block; height: 100%; border-radius: 4px; background: #dc8600; }
  `,
})
export class ReviewForm {
  readonly score = signal(3);
}
