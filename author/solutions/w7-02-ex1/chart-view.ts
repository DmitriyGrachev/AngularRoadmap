import { afterRenderEffect, Component, DestroyRef, ElementRef, inject, input, output, viewChild } from '@angular/core';
import type { Point } from './data';
import { init, type Chart } from './mini-chart';

/** График новых заявок: обёртка над библиотекой mini-chart. */
@Component({
  selector: 'chart-view',
  template: `<div #box class="chart" role="img" [attr.aria-label]="label()"></div>`,
})
export class ChartView {
  readonly points = input.required<readonly Point[]>();
  /** Что сказать тем, кто не видит график. */
  readonly label = input.required<string>();
  readonly picked = output<Point>();

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly destroyRef = inject(DestroyRef);
  private chart?: Chart;

  constructor() {
    afterRenderEffect(() => {
      const points = this.points();
      this.chart ??= this.create(this.box().nativeElement);
      this.chart.setOption({ xAxis: { data: points.map(point => point.name) }, series: [{ type: 'bar', data: points.map(point => point.count) }] });
    });
  }

  private create(element: HTMLElement): Chart {
    const chart = init(element);
    chart.on('click', ({ dataIndex }) => this.picked.emit(this.points()[dataIndex]));
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(element);
    this.destroyRef.onDestroy(() => {
      observer.disconnect();
      chart.dispose();
    });
    return chart;
  }
}
