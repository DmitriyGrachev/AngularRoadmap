// Модуль выполняется один раз, поэтому записи общие для всех, кто его импортирует.
const records = [];

export function log(text) {
  records.push(text);
}

export function history() {
  return [...records];
}
