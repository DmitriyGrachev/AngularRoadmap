// Шаг 2. Проверка ответов сервера. Основа — ваше решение w5-05-ex1.
import type { Issue } from './model.ts';

export function parseIssue(value: unknown, path = 'ответ'): Issue {
  throw new Error(`${path}: проверка ещё не написана`);
}

// TODO: DataError, parsePage
