export function describe(value) {
  if (value === null) return 'null';
  if (Number.isNaN(value)) return 'NaN';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

export function pageLabel(page, total) {
  if (total === 0) return 'Нет страниц';
  const label = `Страница ${page + 1}`;
  return total === undefined || total === null ? label : `${label} из ${total}`;
}

export function toCount(text) {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const count = Number(trimmed);
  return Number.isInteger(count) && count >= 0 ? count : null;
}

export function pageSize(settings) {
  return settings?.pageSize ?? 20;
}

export function isSameIssue(first, second) {
  if (first?.id === undefined || second?.id === undefined) return false;
  return String(first.id) === String(second.id);
}
