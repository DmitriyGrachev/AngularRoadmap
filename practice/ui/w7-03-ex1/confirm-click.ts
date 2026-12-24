import { Directive, input, output } from '@angular/core';

/** Переспрашивает перед опасным действием. */
@Directive({
  selector: '[confirmClick]',
})
export class ConfirmClick {
  /** Вопрос. Атрибут без значения даёт пустую строку. */
  readonly confirmClick = input('');
  readonly confirmed = output<void>();
  // TODO: по нажатию на элемент спросить через confirm(…) и сообщить о согласии.
}
