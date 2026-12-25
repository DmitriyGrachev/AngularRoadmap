import { Component } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, ReactiveFormsModule } from '@angular/forms';
import { map, merge } from 'rxjs';

const NUMBERS = ['+7 900 111-11-11', '+7 900 222-22-22', '+7 900 333-33-33'];
const phones = () => new FormArray(NUMBERS.map(number => new FormControl(number, { nonNullable: true })));

/** Два одинаковых списка телефонов. Отличается только track. */
@Component({
  selector: 'phone-lists',
  imports: [ReactiveFormsModule],
  template: `
    <div class="columns">
      <div class="by-index">
        <h3>track $index</h3>
        @for (phone of byIndex.controls; track $index) { <input [formControl]="phone" [attr.aria-label]="'Слева, телефон ' + ($index + 1)" /> }
      </div>
      <div class="by-control">
        <h3>track phone</h3>
        @for (phone of byControl.controls; track phone) { <input [formControl]="phone" [attr.aria-label]="'Справа, телефон ' + ($index + 1)" /> }
      </div>
    </div>
    <p>
      <button type="button" class="later" (click)="later()">Через 3 секунды убрать первый</button>
      <button type="button" class="restore" (click)="restore()">Вернуть все</button>
    </p>
    <p>Справа строк: <code class="count">{{ state().count }}</code>, dirty: <code class="dirty">{{ state().dirty }}</code></p>
  `,
})
export class PhoneLists {
  protected readonly byIndex = phones();
  protected readonly byControl = phones();
  private readonly now = () => ({ count: this.byControl.length, dirty: this.byControl.dirty });
  // Строки убирает таймер, а не человек: без сигнала экран об этом не узнает.
  protected readonly state = toSignal(merge(this.byIndex.valueChanges, this.byControl.valueChanges).pipe(map(this.now)), { initialValue: this.now() });

  protected later(): void {
    setTimeout(() => {
      this.byIndex.removeAt(0);
      this.byControl.removeAt(0);
    }, 3000);
  }

  protected restore(): void {
    this.byIndex.reset(NUMBERS);
    this.byControl.reset(NUMBERS);
  }
}
