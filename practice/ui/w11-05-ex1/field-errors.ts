// Готовый файл: итог занятия w11-04.
import { HttpErrorResponse } from '@angular/common/http';

/** Поле → что с ним не так, словами сервера. */
export type FieldErrors = Readonly<Record<string, readonly string[]>>;

/** Достаёт fieldErrors из отказа. Тело пришло извне: в нём может быть что угодно. Нечего взять — пустой объект. */
export function fieldErrorsOf(error: unknown): FieldErrors {
  const body: unknown = error instanceof HttpErrorResponse ? error.error : null;
  if (typeof body !== 'object' || body === null || !('fieldErrors' in body)) return {};
  const { fieldErrors } = body;
  if (typeof fieldErrors !== 'object' || fieldErrors === null) return {};

  const result: Record<string, string[]> = {};
  for (const [field, given] of Object.entries(fieldErrors)) {
    const texts = Array.isArray(given) ? given.filter(text => typeof text === 'string') : [];
    if (texts.length > 0) result[field] = texts;
  }
  return result;
}
