import { NgTemplateOutlet } from '@angular/common';
import { Component, contentChild, input, signal, TemplateRef } from '@angular/core';

/** Рамка: внутри — то, что положит родитель. */
@Component({
  selector: 'note-frame',
  template: `
    <div class="head"><ng-content select="[frame-title]">Без названия</ng-content></div>
    <div class="body"><ng-content /></div>
  `,
  styles: `
    :host { display: block; margin-bottom: 12px; border: 1px solid #b9c4ca; border-radius: 8px; }
    .head { padding: 8px 14px; background: #e8edef; font-weight: 600; }
    .body { padding: 10px 14px; }
  `,
})
export class NoteFrame {}

/** Перелистывает значения. Как показать одно — решает родитель. */
@Component({
  selector: 'pager-view',
  imports: [NgTemplateOutlet],
  template: `
    <ng-container *ngTemplateOutlet="item(); context: { $implicit: values()[at()], number: at() + 1 }" />
    <button type="button" (click)="at.set((at() + 1) % values().length)">Следующий</button>
  `,
})
export class PagerView {
  readonly values = input.required<readonly unknown[]>();
  readonly item = contentChild.required(TemplateRef);
  readonly at = signal(0);
}

@Component({
  selector: 'content-example',
  imports: [NoteFrame, PagerView],
  template: `
    <note-frame>
      <b frame-title>Дежурство</b>
      <p>Сегодня отвечает {{ duty() }}.</p>
      <button type="button" (click)="duty.set('Борис')">Передать Борису</button>
    </note-frame>
    <note-frame>Рамка без заголовка показывает запасной текст.</note-frame>

    <pager-view [values]="cities">
      <ng-template let-city let-n="number"><p>{{ n }}. {{ city }}</p></ng-template>
    </pager-view>
  `,
})
export class ContentExample {
  readonly duty = signal('Анна');
  readonly cities = ['Казань', 'Омск', 'Томск'];
}
