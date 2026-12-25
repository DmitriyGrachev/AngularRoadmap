import { Component } from '@angular/core';
import { type ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { type IssuePriority, PRIORITIES } from './models';

/** Срочность одним нажатием. Подпись группы даёт тот, кто её ставит: aria-label или aria-labelledby. */
@Component({
  selector: 'priority-switch',
  imports: [ReactiveFormsModule],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: PrioritySwitch, multi: true }],
  template: `
    @for (option of options; track option.value) {
      <label><input type="radio" [value]="option.value" [formControl]="inner" /> {{ option.label }}</label>
    }
  `, // TODO: чем три точки связаны в одну группу?
})
export class PrioritySwitch implements ControlValueAccessor {
  protected readonly options = PRIORITIES;
  protected readonly inner = new FormControl<IssuePriority | null>(null);

  writeValue(priority: IssuePriority | null): void {
    // TODO
  }

  registerOnChange(changed: (priority: IssuePriority | null) => void): void {
    // TODO
  }

  registerOnTouched(left: () => void): void {
    // TODO
  }

  // TODO: форму могут выключить
}
