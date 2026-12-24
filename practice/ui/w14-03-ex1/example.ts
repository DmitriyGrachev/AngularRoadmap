// Готовый файл: разобранный пример. Одна и та же работа, разный порядок чтения и записи.
import { Component, type ElementRef, signal, viewChild } from '@angular/core';

@Component({
  selector: 'heights-example',
  template: `
    <button type="button" (click)="run('mixed')">Прочитать и сразу записать</button>
    <button type="button" (click)="run('split')">Сначала прочитать всё</button>
    <p>{{ report() }}</p>
    <div class="cards" #cards>@for (width of widths; track $index) { <div class="card" [style.width.%]="width">Заявка с названием, которое занимает разное число строк</div> }</div>
  `,
  styles: '.cards { display: flex; flex-wrap: wrap; align-items: start; gap: 6px; height: 170px; overflow: auto; padding: 6px; border: 1px solid #dce3e6; border-radius: 6px; } .card { box-sizing: border-box; padding: 4px 8px; background: #f1f5f6; }',
})
export class HeightsExample {
  protected readonly widths = Array.from({ length: 1500 }, (_, index) => 12 + index % 40);
  protected readonly report = signal('Полторы тысячи карточек. Каждой нужна высота, кратная 40 пикселям.');
  private readonly cards = viewChild.required<ElementRef<HTMLElement>>('cards');

  protected run(way: 'mixed' | 'split'): void {
    const cards = [...this.cards().nativeElement.children] as HTMLElement[];
    for (const card of cards) card.style.minHeight = '';
    void this.cards().nativeElement.offsetHeight;
    const start = performance.now();
    const round = (height: number) => `${Math.ceil(height / 40) * 40}px`;
    if (way === 'mixed') {
      for (const card of cards) card.style.minHeight = round(card.offsetHeight);
    } else {
      const heights = cards.map(card => card.offsetHeight);
      cards.forEach((card, index) => { card.style.minHeight = round(heights[index]); });
    }
    void this.cards().nativeElement.offsetHeight;
    this.report.set(`${way === 'mixed' ? 'Вперемешку' : 'Двумя проходами'}: ${(performance.now() - start).toFixed(1)} мс.`);
  }
}
