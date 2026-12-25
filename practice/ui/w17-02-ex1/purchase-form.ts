// Готовый файл: итог занятия w17-01.
import { type AbstractControl, FormArray, FormControl, FormGroup, type ValidationErrors, type ValidatorFn } from '@angular/forms';
import { type Item, LIMIT, type Purchase, type PurchaseDraft } from './purchase';

export type ItemForm = FormGroup<{
  id: FormControl<string | null>;
  name: FormControl<string>;
  quantity: FormControl<number | null>;
  price: FormControl<number | null>;
}>;
export type PurchaseForm = FormGroup<{ title: FormControl<string>; items: FormArray<ItemForm> }>;

const filled: ValidatorFn = control => control.value.trim() ? null : { filled: true };
const whole = (min: number, max: number): ValidatorFn => ({ value }) => Number.isInteger(value) && value >= min && value <= max ? null : { whole: { min, max } };

/** Как сравнивают названия. */
export const nameKey = (name: string): string => name.trim().toLowerCase();
export const sumOf = ({ quantity, price }: { quantity: number | null; price: number | null }): number => (quantity ?? 0) * (price ?? 0);
export const totalOf = (items: readonly { quantity: number | null; price: number | null }[]): number => items.reduce((total, item) => total + sumOf(item), 0);

/** Правила, для которых мало одной строки: соседей видит только список. */
function checkItems(control: AbstractControl): ValidationErrors | null {
  const rows = (control as FormArray<ItemForm>).getRawValue(), names = rows.map(({ name }) => nameKey(name)).filter(Boolean);
  const repeated = names.filter((name, index) => names.indexOf(name) !== index);
  const errors = {
    ...(rows.length ? {} : { empty: true }),
    ...(repeated.length ? { repeated } : {}),
    ...(totalOf(rows) > LIMIT ? { limit: LIMIT } : {}),
  };
  return Object.keys(errors).length ? errors : null;
}

function createItem({ id, name, quantity, price }: { readonly [Key in keyof ItemForm['controls']]: ItemForm['controls'][Key]['value'] }): ItemForm {
  return new FormGroup({
    id: new FormControl(id),
    name: new FormControl(name, { nonNullable: true, validators: filled }),
    quantity: new FormControl(quantity, whole(1, 999)),
    price: new FormControl(price, whole(0, 1_000_000)),
  });
}

/** Пустая форма. Данные в неё кладёт fill. */
export function createPurchaseForm(): PurchaseForm {
  return new FormGroup({
    title: new FormControl('', { nonNullable: true, validators: filled }),
    items: new FormArray<ItemForm>([], checkItems),
  });
}

/** Показывает закупку: значения, строки и «никто не трогал». */
export function fill(form: PurchaseForm, { title, items }: Purchase): void {
  // reset меняет значения строк, но не их число: строки собираем заново.
  form.controls.items.clear();
  form.reset({ title });
  form.controls.items.push(items.map((item: Item) => createItem(item)));
}

export function addItem(form: PurchaseForm): void {
  form.controls.items.push(createItem({ id: null, name: '', quantity: 1, price: null }));
}

/** Переставляет саму строку, а не её значения: вместе с ней едут touched, ошибки и поле на экране. */
export function moveItem(form: PurchaseForm, from: number, to: number): void {
  const { items } = form.controls;
  if (to < 0 || to >= items.length) return;
  const row = items.at(from);
  items.removeAt(from, { emitEvent: false });
  items.insert(to, row);
}

/** Отличается ли набранное от закупки. dirty не подходит: удалённая строка его не меняет. */
export function hasChanges(form: PurchaseForm, purchase: Purchase): boolean {
  const { title, items } = form.getRawValue();
  return title.trim() !== purchase.title || items.length !== purchase.items.length || items.some((item, index) => {
    const before = purchase.items[index];
    return item.id !== before.id || item.name.trim() !== before.name || item.quantity !== before.quantity || item.price !== before.price;
  });
}

/** Для сервера. Вызывают, когда форма верна. */
export function draftOf(form: PurchaseForm): PurchaseDraft {
  const { title, items } = form.getRawValue();
  return { title: title.trim(), items: items.map(({ id, name, quantity, price }) => ({ id, name: name.trim(), quantity: quantity ?? 0, price: price ?? 0 })) };
}
