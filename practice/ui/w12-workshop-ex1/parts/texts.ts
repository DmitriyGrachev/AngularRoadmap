// Готовый файл: ключ ошибки → предложение для человека.
import type { ValidationErrors } from '@angular/forms';

const TEXTS: Record<string, (details: { min?: number; max?: number }) => string> = {
  short: ({ min }) => `Не меньше ${min} символов.`,
  long: ({ max }) => `Не больше ${max} символов.`,
  taken: () => 'Заявка с таким названием уже есть.',
  details: () => 'Для высокой срочности опишите последствия: не меньше 20 символов.',
};

/** Первая из ошибок словами. Ошибок нет — пустая строка. */
export function textOf(errors: ValidationErrors | null): string {
  const [key] = Object.keys(errors ?? {});
  if (!key) return '';
  // Ошибка сервера — уже готовое предложение.
  if (key === 'server') return String(errors?.[key]);
  return TEXTS[key]?.(errors?.[key]) ?? 'Проверьте значение.';
}
