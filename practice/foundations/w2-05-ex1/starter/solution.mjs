/** Готовый класс ошибки. Подробно о классах — неделя 3; здесь нужна строка throw new ParseError(номер, причина). */
export class ParseError extends Error {
  constructor(line, reason) {
    super(`Строка ${line}: ${reason}`);
    this.name = 'ParseError';
    this.line = line;
  }
}

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];

/** 'ISS-12 | high | Исправить поиск | 2026-10-20' → { id, priority, title, due }. Иначе ParseError. */
export function parseLine(text, line) {
  // TODO: ровно четыре части без лишних пробелов; id вида ISS-число; срочность в верхнем регистре; настоящая дата.
  const [id, priority, title, due] = text.split('|');
  return { id, priority, title, due };
}

/** Сколько дней от today до due. Обе даты — строки ГГГГ-ММ-ДД; прошедший срок даёт отрицательное число. */
export function daysUntil(due, today) {
  // TODO: разность дат считается в миллисекундах.
  return 0;
}

/** «сегодня», «через 1 день», «через 2 дня», «через 5 дней», «просрочена на 3 дня». */
export function dueText(days) {
  // TODO: форму слова подскажет new Intl.PluralRules('ru').select(число).
  return `через ${days} дней`;
}

/** 2026-10-05 → 05.10.2026 */
export function formatDate(iso) {
  // TODO: для такой записи объект Date не нужен.
  return iso;
}

/** Настройки из localStorage. Повреждённый текст, null и не-объект дают { pageSize: 20, theme: 'light' }. */
export function readSettings(text) {
  // TODO: JSON.parse бросает исключение; часть полей может отсутствовать.
  return JSON.parse(text);
}
