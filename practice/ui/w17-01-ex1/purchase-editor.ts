import { Component, effect, input, output } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import type { Purchase, PurchaseDraft } from './purchase';
import { createPurchaseForm, fill, hasChanges } from './purchase-form';

@Component({
  selector: 'purchase-editor',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form" (ngSubmit)="submit()">
      <label for="title">Для чего закупка</label>
      <input id="title" formControlName="title" aria-describedby="title-error" />
      <p class="error" id="title-error"></p>

      <ol class="items"></ol>

      <div class="actions"><button type="submit" class="save">Отправить</button></div>
    </form>
  `, // TODO: строки, суммы, ошибки, «Добавить строку», «Отменить правки»
})
export class PurchaseEditor {
  readonly purchase = input.required<Purchase>();
  readonly saved = output<PurchaseDraft>();
  protected readonly form = createPurchaseForm();

  constructor() {
    effect(() => fill(this.form, this.purchase()));
  }

  /** Страница спросит перед уходом. */
  hasChanges(): boolean {
    return hasChanges(this.form, this.purchase());
  }

  protected submit(): void {
    // TODO
  }
}
