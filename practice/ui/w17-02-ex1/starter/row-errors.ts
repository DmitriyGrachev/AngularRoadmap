import type { AbstractControl, FormGroup } from '@angular/forms';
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

/** Запоминает строки перед отправкой. */
export function remember(rows: readonly FormGroup[]): readonly SentRow[] {
  return []; // TODO
}

/** Сервер вернул строки в том же порядке. Отдаёт номера отправленным строкам. */
export function numberRows(sent: readonly SentRow[], saved: readonly { readonly id: string }[]): void {
  // TODO
}

/** Ставит полю ошибку server. Значение уже не то, что отправляли, — не трогает его и отвечает false. */
export function refuseField(control: AbstractControl, sentValue: unknown, texts: readonly string[]): boolean {
  return false; // TODO
}

/** Раскладывает отказ по строкам. rows — строки формы сейчас, visible — поля, рядом с которыми есть место для текста. */
export function refuseRows(rows: readonly FormGroup[], sent: readonly SentRow[], errors: FieldErrors, visible: readonly string[]): Refusal {
  return { placed: 0, homeless: [] }; // TODO
}

/** Снимает ошибки сервера во всей форме. Правила самих полей остаются в силе. */
export function forgetRefusals(control: AbstractControl): void {
  // TODO
}
