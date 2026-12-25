import { Directive, ElementRef, inject } from '@angular/core';
import { type ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/** Человек пишет «1:30» или «1 ч 30 мин», форма получает 90. */
@Directive({
  selector: 'input[durationInput]',
  host: { autocomplete: 'off' }, // TODO: что должно случиться при наборе и при уходе?
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: DurationInput, multi: true }], // TODO: кто скажет форме «непонятно»?
})
export class DurationInput implements ControlValueAccessor {
  private readonly input: HTMLInputElement = inject(ElementRef).nativeElement;

  /** Форма меняет значение. */
  writeValue(minutes: number | null): void {
    // TODO
  }

  /** Форма даёт функцию: вызывайте её с новым значением. */
  registerOnChange(changed: (minutes: number | null) => void): void {
    // TODO
  }

  /** И вторую: вызывайте её, когда из поля вышли. */
  registerOnTouched(left: () => void): void {
    // TODO
  }

  // TODO: форму могут выключить
}
