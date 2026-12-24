import { Directive, input, output } from '@angular/core';

/** Переспрашивает перед опасным действием. */
@Directive({
  selector: '[confirmClick]',
  host: { '(click)': 'ask()' },
})
export class ConfirmClick {
  /** Вопрос. Атрибут без значения даёт пустую строку. */
  readonly confirmClick = input('');
  readonly confirmed = output<void>();

  protected ask(): void {
    if (confirm(this.confirmClick() || 'Вы уверены?')) this.confirmed.emit();
  }
}
