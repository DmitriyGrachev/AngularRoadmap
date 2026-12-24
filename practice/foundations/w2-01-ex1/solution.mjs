/** Название вида значения: 'null', 'NaN', 'array' или результат typeof. */
export function describe(value) {
  // TODO: typeof ошибается в трёх случаях — проверьте их раньше.
  return typeof value;
}

/** «Страница 1 из 4». page приходит из API и считается с нуля. */
export function pageLabel(page, total) {
  // TODO: 0 — обычное значение; общего числа страниц может не быть.
  if (!page || !total) return 'Нет страниц';
  return `Страница ${page + 1} из ${total}`;
}

/** Целое неотрицательное число из текста поля или null. */
export function toCount(text) {
  // TODO: пустая строка, пробелы, '12a', '-1' и '1.5' числом не считаются.
  return Number(text);
}

/** Размер страницы из настроек; по умолчанию 20. */
export function pageSize(settings) {
  // TODO: настроек может не быть, а 0 — допустимое значение.
  return settings.pageSize || 20;
}

/** Одна ли это заявка: id бывает числом из API и строкой из адреса. */
export function isSameIssue(first, second) {
  // TODO: сравните id как строки; отсутствующая заявка ни с чем не совпадает.
  return first.id == second.id;
}
