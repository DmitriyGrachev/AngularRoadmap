export class ParseError extends Error {
  constructor(line, reason) {
    super(`Строка ${line}: ${reason}`);
    this.name = 'ParseError';
    this.line = line;
  }
}

const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const DAY = 24 * 60 * 60 * 1000;
const FORMS = { one: 'день', few: 'дня', many: 'дней', other: 'дня' };

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(text);
  // 2026-02-30 превращается в другое число или в Invalid Date: сверяем обратную запись.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

export function parseLine(text, line) {
  const parts = text.split('|').map(part => part.trim());
  if (parts.length !== 4) throw new ParseError(line, `ожидалось 4 части, получено ${parts.length}`);
  const [id, rawPriority, title, due] = parts, priority = rawPriority.toUpperCase();
  if (!/^ISS-\d+$/.test(id)) throw new ParseError(line, `неверный номер «${id}»`);
  if (!PRIORITIES.includes(priority)) throw new ParseError(line, `неизвестная срочность «${rawPriority}»`);
  if (title === '') throw new ParseError(line, 'пустая тема');
  if (!isDate(due)) throw new ParseError(line, `неверная дата «${due}»`);
  return { id, priority, title, due };
}

export function daysUntil(due, today) {
  return Math.round((new Date(due) - new Date(today)) / DAY);
}

export function dueText(days) {
  if (days === 0) return 'сегодня';
  const count = Math.abs(days), word = FORMS[new Intl.PluralRules('ru').select(count)];
  return days > 0 ? `через ${count} ${word}` : `просрочена на ${count} ${word}`;
}

export function formatDate(iso) {
  return iso.split('-').reverse().join('.');
}

export function readSettings(text) {
  const defaults = { pageSize: 20, theme: 'light' };
  try {
    const value = JSON.parse(text);
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return defaults;
    return { ...defaults, ...value };
  } catch {
    return defaults;
  }
}
