// Готовый файл: поле суммы с тремя ошибками. Найдёте их в разобранном примере.
import { JsonPipe } from '@angular/common';
import { Component, Directive, ElementRef, inject } from '@angular/core';
import { type ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';

const grouped = (amount: number | null): string => amount === null ? '' : String(amount).replace(/\B(?=(\d{3})+$)/g, ' ');

/** «1250000» показывает как «1 250 000». */
@Directive({
  selector: 'input[amountInput]',
  host: { inputmode: 'numeric', '(input)': 'type()', '(blur)': 'left()' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: AmountInput, multi: true }],
})
export class AmountInput implements ControlValueAccessor {
  private readonly input: HTMLInputElement = inject(ElementRef).nativeElement;
  private changed: (amount: number | null) => void = () => {};
  protected left: () => void = () => {};

  registerOnChange(changed: (amount: number | null) => void): void { this.changed = changed; }
  registerOnTouched(left: () => void): void { this.left = left; }

  writeValue(amount: number | null): void {
    this.input.value = grouped(amount);
    this.changed(amount);
  }

  protected type(): void {
    const digits = this.input.value.replace(/\D/g, ''), amount = digits ? Number(digits) : null;
    this.input.value = grouped(amount);
    this.changed(amount);
  }
}

@Component({
  selector: 'amount-demo',
  imports: [AmountInput, JsonPipe, ReactiveFormsModule],
  template: `
    <label for="amount">Сумма, ₽</label>
    <input id="amount" amountInput [formControl]="amount" />
    <p>
      <button type="button" class="load" (click)="amount.reset(1250000)">Загрузить 1 250 000</button>
      <button type="button" class="off" (click)="amount.disabled ? amount.enable() : amount.disable()">{{ amount.disabled ? 'Включить' : 'Выключить' }}</button>
    </p>
    <pre class="preview-log">значение {{ amount.value | json }}, dirty {{ amount.dirty }}, touched {{ amount.touched }}, disabled {{ amount.disabled }}</pre>
  `,
})
export class AmountDemo {
  protected readonly amount = new FormControl<number | null>(null);
}
