import type { ValidationErrors } from '@angular/forms';

const TEXTS: Record<string, (details: { min?: number; max?: number }) => string> = {
  short: ({ min }) => min === 1 ? 'Заполните это поле.' : `Не меньше ${min} символов.`,
  long: ({ max }) => `Не больше ${max} символов.`,
  duration: () => 'Не понимаю. Напишите «90», «1:30» или «1 ч 30 мин».',
  min: () => 'Хотя бы одна минута.',
  taken: () => 'Заявка с таким названием уже есть.',
  details: () => 'Для высокого приоритета опишите последствия: не меньше 20 символов.',
};

/** Первая из ошибок словами. Ошибок нет — пустая строка. */
export function textOf(errors: ValidationErrors | null): string {
  const [key] = Object.keys(errors ?? {});
  if (!key) return '';
  // Ошибка сервера — уже готовое предложение.
  if (key === 'server') return String(errors?.[key]);
  return TEXTS[key]?.(errors?.[key]) ?? 'Проверьте значение.';
}
