import { Component, ElementRef, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { type ControlValueAccessor, FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import { type IssuePriority, PRIORITIES } from './models';

let count = 0;

/** Срочность одним нажатием. Подпись группы даёт тот, кто её ставит: aria-label или aria-labelledby. */
@Component({
  selector: 'priority-switch',
  imports: [ReactiveFormsModule],
  host: { role: 'radiogroup', '(focusout)': 'leave($event)' },
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: PrioritySwitch, multi: true }],
  template: `
    @for (option of options; track option.value) {
      <label><input type="radio" [attr.name]="name" [value]="option.value" [formControl]="inner" /> {{ option.label }}</label>
    }
  `,
})
export class PrioritySwitch implements ControlValueAccessor {
  protected readonly options = PRIORITIES;
  /** Одно имя — одна группа для стрелок и Tab. attr — потому что [name] забирает себе директива Angular, и до страницы имя не доходит. */
  protected readonly name = `priority-${++count}`;
  protected readonly inner = new FormControl<IssuePriority | null>(null);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private changed: (priority: IssuePriority | null) => void = () => {};
  private left: () => void = () => {};

  constructor() {
    this.inner.valueChanges.pipe(takeUntilDestroyed()).subscribe(priority => this.changed(priority));
  }

  /** emitEvent: false — иначе значение, которое дала форма, вернётся к ней как правка человека. */
  writeValue(priority: IssuePriority | null): void {
    this.inner.setValue(priority, { emitEvent: false });
  }

  registerOnChange(changed: (priority: IssuePriority | null) => void): void {
    this.changed = changed;
  }

  registerOnTouched(left: () => void): void {
    this.left = left;
  }

  setDisabledState(disabled: boolean): void {
    if (disabled) this.inner.disable({ emitEvent: false });
    else this.inner.enable({ emitEvent: false });
  }

  /** Переход между точками внутри группы — ещё не уход. */
  protected leave({ relatedTarget }: FocusEvent): void {
    if (!(relatedTarget instanceof Node && this.host.contains(relatedTarget))) this.left();
  }
}
