// Готовый файл: директива из урока w7-03. Можно заменить своей.
import { Directive, ElementRef, inject, output } from '@angular/core';

/** Сообщает о нажатии за пределами элемента. */
@Directive({
  selector: '[clickOutside]',
  host: { '(document:click)': 'check($event)' },
})
export class ClickOutside {
  readonly clickOutside = output<void>();
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected check(event: Event): void {
    if (event.target instanceof Node && !this.element.contains(event.target)) this.clickOutside.emit();
  }
}
