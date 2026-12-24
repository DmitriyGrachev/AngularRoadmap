import { afterNextRender, afterRenderEffect, Component, DestroyRef, type ElementRef, inject, input, signal, viewChild } from '@angular/core';

/** Длинный текст в несколько строк. Кнопка появляется, только если текст не поместился. */
@Component({
  selector: 'long-text',
  template: `
    <p #box class="box" [class.cut]="!open()" [style.--lines]="lines()">{{ text() }}</p>
    @if (overflows()) { <button type="button" class="more" [attr.aria-expanded]="open()" (click)="open.set(!open())">{{ open() ? 'Свернуть' : 'Показать полностью' }}</button> }
  `,
  styles: `
    .box { margin: 0; white-space: pre-line; }
    .cut { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--lines); overflow: hidden; }
    .more { margin-top: 4px; }
  `,
})
export class LongText {
  readonly text = input.required<string>();
  readonly lines = input(3);
  protected readonly open = signal(false);
  protected readonly overflows = signal(false);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly width = signal(0);

  constructor() {
    const sizes = new ResizeObserver(([entry]) => this.width.set(entry.contentRect.width));
    afterNextRender(() => sizes.observe(this.box().nativeElement));
    inject(DestroyRef).onDestroy(() => sizes.disconnect());

    // read: Angular сначала закончит записи всех компонентов, потом выполнит все чтения. Раскладка считается один раз.
    afterRenderEffect({
      read: () => {
        this.text();
        this.lines();
        this.width();
        if (this.open()) return; // раскрытый текст помещается всегда, это ничего не говорит
        const box = this.box().nativeElement;
        this.overflows.set(box.scrollHeight > box.clientHeight);
      },
    });
  }
}
