/** Готовый класс: throw new RowError('причина') отличает неверную строку от ошибки в самом коде. */
class RowError extends Error {}

/**
 * Читает выгрузку целиком: { issues, errors }.
 * issues — [{ id, priority, status, title, assignee, due }], errors — [{ line, reason }].
 */
export function parseIssues(text) {
  const issues = [], errors = [];
  // TODO: пройдите по строкам; неверная строка попадает в errors и не мешает остальным.
  return { issues, errors };
}
