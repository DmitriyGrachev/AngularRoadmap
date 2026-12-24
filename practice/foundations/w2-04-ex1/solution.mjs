/** Копия списка: сначала HIGH, затем MEDIUM, затем LOW; внутри срочности — по теме, по-русски. */
export function sortByPriority(issues) {
  // TODO: sort меняет сам массив и без функции сравнивает строки.
  return issues.sort();
}

/** { OPEN: […], IN_PROGRESS: […], DONE: […] }: все три ключа есть всегда. */
export function groupByStatus(issues) {
  // TODO: один проход по списку, порядок внутри группы сохраняется.
  return {};
}

/** Map: id → заявка. */
export function indexById(issues) {
  // TODO: new Map принимает массив пар [ключ, значение].
  return new Map();
}

/** Имена исполнителей без повторов, по алфавиту. Заявки без исполнителя пропускаются. */
export function assignees(issues) {
  // TODO: Set убирает повторы.
  return [];
}

/** [{ name, open }]: незакрытые заявки исполнителя. Сначала самые загруженные, при равенстве — по имени. */
export function workload(issues) {
  // TODO: сначала посчитать, затем превратить в массив и отсортировать.
  return [];
}

/** «ISS-1 · Не приходит письмо · Анна» или «… · без исполнителя». Разберите объект прямо в параметре. */
export function cardLine(issue) {
  // TODO: assignee бывает и undefined, и null.
  return issue.id;
}
