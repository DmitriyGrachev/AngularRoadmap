import { Directive, ElementRef, inject } from '@angular/core';
import { type ControlValueAccessor, NG_VALIDATORS, NG_VALUE_ACCESSOR, type ValidationErrors, type Validator } from '@angular/forms';
import { formatDuration, readDuration } from './duration';

/** Человек пишет «1:30» или «1 ч 30 мин», форма получает 90. */
@Directive({
  selector: 'input[durationInput]',
  host: { autocomplete: 'off', '(input)': 'type()', '(blur)': 'leave()' },
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: DurationInput, multi: true },
    { provide: NG_VALIDATORS, useExisting: DurationInput, multi: true },
  ],
})
export class DurationInput implements ControlValueAccessor, Validator {
  private readonly input: HTMLInputElement = inject(ElementRef).nativeElement;
  private changed: (minutes: number | null) => void = () => {};
  private left: () => void = () => {};

  /** Форма меняет значение. Пишем прямо в поле: привязка [value] не заметила бы, что человек успел набрать другое. */
  writeValue(minutes: number | null): void {
    this.input.value = formatDuration(minutes);
  }

  registerOnChange(changed: (minutes: number | null) => void): void {
    this.changed = changed;
  }

  registerOnTouched(left: () => void): void {
    this.left = left;
  }

  setDisabledState(disabled: boolean): void {
    this.input.disabled = disabled;
  }

  /** Значение null бывает и у пустого поля, и у непонятного. Отличить их может только поле. */
  validate(): ValidationErrors | null {
    return readDuration(this.input.value).ok ? null : { duration: true };
  }

  protected type(): void {
    const reading = readDuration(this.input.value);
    this.changed(reading.ok ? reading.minutes : null);
  }

  /** Приводим к одному виду, когда человек закончил. Непонятное оставляем: исправлять легче, чем писать заново. */
  protected leave(): void {
    const reading = readDuration(this.input.value);
    if (reading.ok) this.input.value = formatDuration(reading.minutes);
    this.left();
  }
}
