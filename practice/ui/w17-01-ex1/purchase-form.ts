import { FormArray, FormControl, FormGroup } from '@angular/forms';
import type { Purchase, PurchaseDraft } from './purchase';

/** Одна строка закупки. У новой ещё нет номера, у пустого числового поля нет числа. */
export type ItemForm = FormGroup<{
  id: FormControl<string | null>;
  name: FormControl<string>;
  quantity: FormControl<number | null>;
  price: FormControl<number | null>;
}>;
export type PurchaseForm = FormGroup<{ title: FormControl<string>; items: FormArray<ItemForm> }>;

/** Пустая форма. Данные в неё кладёт fill. */
export function createPurchaseForm(): PurchaseForm {
  return new FormGroup({
    title: new FormControl('', { nonNullable: true }),
    items: new FormArray<ItemForm>([]),
  }); // TODO: правила
}

/** Показывает закупку. Годится и для пустой формы, и для заполненной. */
export function fill(form: PurchaseForm, purchase: Purchase): void {
  form.reset({ title: purchase.title }); // TODO: строки
}

/** Пустая строка в конце: количество 1, номера и цены нет. */
export function addItem(form: PurchaseForm): void {
  // TODO
}

/** Переставляет строку. Места to нет — ничего не делает. */
export function moveItem(form: PurchaseForm, from: number, to: number): void {
  // TODO
}

/** Отличается ли набранное от закупки. */
export function hasChanges(form: PurchaseForm, purchase: Purchase): boolean {
  return form.dirty; // TODO: всегда ли этого хватает?
}

/** Для сервера. Вызывают, когда форма верна. */
export function draftOf(form: PurchaseForm): PurchaseDraft {
  return { title: form.getRawValue().title, items: [] }; // TODO
}
