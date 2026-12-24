import { type AfterViewInit, ChangeDetectorRef, Component, type ElementRef, inject, input, signal, viewChild } from '@angular/core';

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
export class LongText implements AfterViewInit {
  readonly text = input.required<string>();
  readonly lines = input(3);
  protected readonly open = signal(false);
  protected readonly overflows = signal(false);
  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly changes = inject(ChangeDetectorRef);

  // TODO: сейчас каждый компонент читает размеры и тут же пишет в страницу. А новый текст и новая ширина не замечены
  ngAfterViewInit(): void {
    const box = this.box().nativeElement;
    this.overflows.set(box.scrollHeight > box.clientHeight);
    this.changes.detectChanges();
  }
}
