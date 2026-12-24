const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH'];
const STATUSES = ['OPEN', 'IN_PROGRESS', 'DONE'];

/** Отличает неверную строку выгрузки от ошибки в самом коде. */
class RowError extends Error {}

function isDate(text) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Прочерк в выгрузке означает «нет значения». */
const orNull = text => text === '-' ? null : text;

function parseLine(text) {
  const parts = text.split('|').map(part => part.trim());
  if (parts.length !== 6) throw new RowError(`ожидалось 6 частей, получено ${parts.length}`);
  const [id, rawPriority, status, title, assignee, due] = parts, priority = rawPriority.toUpperCase();
  if (!/^ISS-\d+$/.test(id)) throw new RowError(`неверный номер «${id}»`);
  if (!PRIORITIES.includes(priority)) throw new RowError(`неизвестная срочность «${rawPriority}»`);
  if (!STATUSES.includes(status)) throw new RowError(`неизвестный статус «${status}»`);
  if (title === '') throw new RowError('пустая тема');
  if (assignee === '') throw new RowError('пустой исполнитель: вместо имени нужен прочерк');
  if (due !== '-' && !isDate(due)) throw new RowError(`неверная дата «${due}»`);
  return { id, priority, status, title, assignee: orNull(assignee), due: orNull(due) };
}

export function parseIssues(text) {
  const issues = [], errors = [], seen = new Set();
  for (const [index, raw] of text.split('\n').entries()) {
    const row = raw.trim();
    if (row === '' || row.startsWith('#')) continue;
    try {
      const issue = parseLine(row);
      if (seen.has(issue.id)) throw new RowError(`повтор номера ${issue.id}`);
      seen.add(issue.id);
      issues.push(issue);
    } catch (error) {
      if (!(error instanceof RowError)) throw error;
      errors.push({ line: index + 1, reason: error.message });
    }
  }
  return { issues, errors };
}
