import { type AbstractControl, FormArray, FormGroup } from '@angular/forms';
import type { FieldErrors } from './field-errors';

/** Строка формы и значения, с которыми её отправили. */
export interface SentRow {
  readonly row: FormGroup;
  readonly values: Readonly<Record<string, unknown>>;
}

/** Сколько полей отмечено и какие тексты остались без места. */
export interface Refusal {
  readonly placed: number;
  readonly homeless: readonly string[];
}

/** Запоминает строки перед отправкой. Пока идёт ответ, их переставят, удалят и исправят. */
export function remember(rows: readonly FormGroup[]): readonly SentRow[] {
  return rows.map(row => ({ row, values: row.getRawValue() }));
}

/** Сервер вернул строки в том же порядке. Без номера второе сохранение создало бы строку заново. */
export function numberRows(sent: readonly SentRow[], saved: readonly { readonly id: string }[]): void {
  sent.forEach(({ row }, index) => row.controls['id'].setValue(saved[index].id));
}

/** Ставит отказ полю. Значение уже другое — отказ относился к прошлому, и поле не трогаем. */
export function refuseField(control: AbstractControl, sentValue: unknown, texts: readonly string[]): boolean {
  if (control.value !== sentValue) return false;
  control.setErrors({ server: texts.join(' ') });
  return true;
}

/** Раскладывает отказ по строкам. rows — строки формы сейчас, visible — поля, рядом с которыми есть место для текста. */
export function refuseRows(rows: readonly FormGroup[], sent: readonly SentRow[], errors: FieldErrors, visible: readonly string[]): Refusal {
  const homeless: string[] = [];
  let placed = 0;
  for (const [path, texts] of Object.entries(errors)) {
    // Номер значит место в отправленном списке. На экране порядок уже может быть другим.
    const [, index, field] = /^items\[(\d+)\]\.(\w+)$/.exec(path) ?? [], about = sent[Number(index)];
    if (about && !rows.includes(about.row)) continue;
    if (!about || !visible.includes(field)) homeless.push(...texts);
    else if (refuseField(about.row.controls[field], about.values[field], texts)) placed++;
  }
  return { placed, homeless };
}

/** Снимает ошибки сервера во всей форме. Правила самих полей остаются в силе. */
export function forgetRefusals(control: AbstractControl): void {
  if (control instanceof FormGroup || control instanceof FormArray) Object.values(control.controls).forEach(forgetRefusals);
  else if (control.hasError('server')) control.updateValueAndValidity();
}
