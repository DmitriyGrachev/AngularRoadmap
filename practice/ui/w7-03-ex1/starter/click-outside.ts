import { Directive, output } from '@angular/core';

/** Сообщает о нажатии за пределами элемента. */
@Directive({
  selector: '[clickOutside]',
})
export class ClickOutside {
  readonly clickOutside = output<void>();
  // TODO: слушать нажатия по всему документу.
}
