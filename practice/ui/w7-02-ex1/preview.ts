// Готовый файл: страница занятия. Запуск: npm.cmd run practice:ui -- w7-02
import { afterEveryRender, Component, signal } from '@angular/core';
import { ChartView } from './chart-view';
import { MONTH, WEEK, type Point } from './data';
import { LifeExample } from './example';
import { liveCharts } from './mini-chart';

@Component({
  selector: 'lesson-preview',
  imports: [ChartView, LifeExample],
  template: `
    <section class="preview"><p class="label">Разобранный пример</p><life-example /></section>
    <section class="preview">
      <p class="label">Ваш компонент</p>
      <p>
        <button type="button" (click)="shown.set(!shown())">{{ shown() ? 'Убрать график' : 'Показать график' }}</button>
        <button type="button" (click)="points.set(week)">Неделя</button>
        <button type="button" (click)="points.set(month)">Месяц</button>
        <label>Ширина <input #range type="range" min="240" max="800" [value]="width()" (input)="width.set(range.valueAsNumber)"></label>
      </p>
      @if (shown()) {
        <div [style.width.px]="width()">
          <chart-view [points]="points()" label="Новые заявки" (picked)="picked.set($event)" />
        </div>
      }
      <p class="preview-log">Выбрано: {{ picked()?.name ?? '—' }} · неосвобождённых графиков: {{ live() }}</p>
    </section>
  `,
})
export class Preview {
  readonly week = WEEK;
  readonly month = MONTH;
  readonly shown = signal(true);
  readonly width = signal(520);
  readonly points = signal<readonly Point[]>(WEEK);
  readonly picked = signal<Point | null>(null);
  readonly live = signal(0);

  constructor() {
    // Фаза read идёт последней: к этому времени графики уже созданы или освобождены.
    afterEveryRender({ read: () => this.live.set(liveCharts()) });
  }
}
