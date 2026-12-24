import { Component, input, output } from '@angular/core';
import type { Point } from './data';

/** График новых заявок: обёртка над библиотекой mini-chart. */
@Component({
  selector: 'chart-view',
  template: `<div class="chart">TODO: график</div>`,
})
export class ChartView {
  readonly points = input.required<readonly Point[]>();
  /** Что сказать тем, кто не видит график. */
  readonly label = input.required<string>();
  readonly picked = output<Point>();
}
